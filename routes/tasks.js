const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const telegramBot = require('../telegram-bot');

// Konfigurace multer pro nahrávání obrázků
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'public/uploads/');
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'task-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  fileFilter: function (req, file, cb) {
    // Povolit pouze obrázky
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Pouze obrázky jsou povoleny!'), false);
    }
  },
  limits: {
    fileSize: 5 * 1024 * 1024 // Max 5MB
  }
});

// Export router funkce, která přijme db instanci
module.exports = (db) => {
  
  // Přehled úkolů
  router.get('/', (req, res) => {
    // Načíst úkoly s počtem nepřečtených odpovědí
    // Řazení: status -> priorita -> přeterminované -> dnes -> budoucí -> bez termínu (nejnovější první)
    db.all(
      `SELECT t.*, 
        (SELECT COUNT(*) FROM task_responses WHERE task_id = t.id AND confirmed_by IS NULL) as unread_count
       FROM tasks t 
       ORDER BY 
         CASE WHEN t.status = 'open' THEN 0 ELSE 1 END,
         CASE WHEN t.priority = 'high' THEN 0 ELSE 1 END,
         CASE 
           WHEN t.due_date < date('now') THEN 0
           WHEN t.due_date = date('now') THEN 1
           WHEN t.due_date > date('now') THEN 2
           WHEN t.due_date IS NULL THEN 3
         END,
         CASE WHEN t.due_date IS NULL THEN t.created_at END DESC,
         t.due_date ASC`,
      [],
      (err, tasks) => {
        if (err) {
          console.error('Chyba databáze:', err);
          return res.status(500).send('Chyba databáze');
        }
        
        // Načíst zprávy s počtem nepotvrzených odpovědí
        db.all(
          `SELECT m.*, 
            (SELECT COUNT(*) FROM message_responses WHERE message_id = m.id AND confirmed_by IS NULL) as unconfirmed_count
           FROM messages m 
           ORDER BY m.created_at DESC`,
          [],
          (err, messages) => {
            if (err) {
              console.error('Chyba databáze messages:', err);
              messages = [];
            }
            
            // Načíst VŠECHNY plánované aktivity (pro počet)
            db.all(
              `SELECT * FROM planned_activities 
                WHERE status = 'planned'
                ORDER BY planned_date ASC`,
              [],
              (err, allActivities) => {
                if (err) {
                  console.error('Chyba databáze allActivities:', err);
                  allActivities = [];
                }
                
                // Načíst aktivity do 14 dnů (pro zobrazení)
                const fourteenDaysFromNow = new Date();
                fourteenDaysFromNow.setDate(fourteenDaysFromNow.getDate() + 14);
                const dateLimit = fourteenDaysFromNow.toISOString().split('T')[0];
                
                db.all(
                  `SELECT * FROM planned_activities 
                    WHERE status = 'planned' 
                    AND date(planned_date) <= date(?)
                    ORDER BY planned_date ASC`,
                  [dateLimit],
                  (err, upcomingActivities) => {
                    if (err) {
                      console.error('Chyba databáze upcomingActivities:', err);
                      upcomingActivities = [];
                    }
                    
                    // Načíst kontakty pro výběr jména
                    db.all(
                      `SELECT * FROM contacts WHERE active = 1 ORDER BY display_name ASC`,
                      [],
                      (err, contacts) => {
                        if (err) {
                          console.error('Chyba databáze contacts:', err);
                          contacts = [];
                        }
                        
                        // Spočítat nové úkoly (neviděné managementem)
                        db.get(
                          `SELECT COUNT(*) as count
                           FROM tasks t
                           WHERE t.status = 'open' AND t.is_new = 1`,
                          [],
                          (err, result) => {
                            const newTasksCount = err ? 0 : result.count;
                            console.log('📊 Management Dashboard - Nové úkoly (neviděné):', newTasksCount);
                            
                            // Spočítat nové zprávy
                            db.get(
                              `SELECT COUNT(*) as count
                               FROM messages m
                               WHERE m.status = 'active' AND m.is_new = 1`,
                              [],
                              (err, result) => {
                                const newMessagesCount = err ? 0 : result.count;
                                console.log('📊 Management Dashboard - Nové zprávy (neviděné):', newMessagesCount);
                                
                                // Spočítat nové plánované aktivity
                                db.get(
                                  `SELECT COUNT(*) as count
                                   FROM planned_activities
                                   WHERE is_new = 1`,
                                  [],
                                  (err, result) => {
                                    const newActivitiesCount = err ? 0 : result.count;
                                    console.log('📊 Management Dashboard - Nové plánované aktivity (neviděné):', newActivitiesCount);
                                    
                                    res.render('index', { 
                                      tasks, 
                                      messages, 
                                      allActivities, 
                                      upcomingActivities, 
                                      newTasksCount, 
                                      newMessagesCount, 
                                      newActivitiesCount,
                                      contacts 
                                    });
                                  }
                                );
                              }
                            );
                          }
                        );
                      }
                    );
                  }
                );
              }
            );
          }
        );
      }
    );
  });

  // Employee Board - Dashboard (kopie management dashboardu)
  router.get('/employee-board', (req, res) => {
    db.all(
      `SELECT t.*, 
        (SELECT COUNT(*) FROM task_responses WHERE task_id = t.id AND confirmed_by IS NULL) as unread_count
       FROM tasks t 
       LEFT JOIN contacts c1 ON t.created_by = c1.name
       LEFT JOIN contacts c2 ON t.assigned_to = c2.name
       WHERE NOT (COALESCE(c1.role, '') = 'vedeni' AND COALESCE(c2.role, '') = 'vedeni')
       ORDER BY 
         CASE WHEN t.status = 'open' THEN 0 ELSE 1 END,
         CASE WHEN t.priority = 'high' THEN 0 ELSE 1 END,
         CASE 
           WHEN t.due_date < date('now') THEN 0
           WHEN t.due_date = date('now') THEN 1
           WHEN t.due_date > date('now') THEN 2
           WHEN t.due_date IS NULL THEN 3
         END,
         CASE WHEN t.due_date IS NULL THEN t.created_at END DESC,
         t.due_date ASC`,
      [],
      (err, tasks) => {
        if (err) {
          console.error('Chyba databáze:', err);
          return res.status(500).send('Chyba databáze');
        }
        
        // Načíst zprávy s počtem nepotvrzených odpovědí
        db.all(
          `SELECT m.*, 
            (SELECT COUNT(*) FROM message_responses WHERE message_id = m.id AND confirmed_by IS NULL) as unconfirmed_count
           FROM messages m 
           LEFT JOIN contacts c1 ON m.author = c1.name
           LEFT JOIN contacts c2 ON m.assigned_to = c2.name
           WHERE NOT (COALESCE(c1.role, '') = 'vedeni' AND COALESCE(c2.role, '') = 'vedeni')
           ORDER BY m.created_at DESC`,
          [],
          (err, messages) => {
            if (err) {
              console.error('Chyba databáze messages:', err);
              messages = [];
            }
            
            // Načíst VŠECHNY plánované aktivity (pro počet)
            db.all(
              `SELECT * FROM planned_activities 
                WHERE status = 'planned'
                ORDER BY planned_date ASC`,
              [],
              (err, allActivities) => {
                if (err) {
                  console.error('Chyba databáze allActivities:', err);
                  allActivities = [];
                }
                
                // Načíst aktivity do 14 dnů (pro zobrazení)
                const fourteenDaysFromNow = new Date();
                fourteenDaysFromNow.setDate(fourteenDaysFromNow.getDate() + 14);
                const dateLimit = fourteenDaysFromNow.toISOString().split('T')[0];
                
                db.all(
                  `SELECT * FROM planned_activities 
                    WHERE status = 'planned' 
                    AND date(planned_date) <= date(?)
                    ORDER BY planned_date ASC`,
                  [dateLimit],
                  (err, upcomingActivities) => {
                    if (err) {
                      console.error('Chyba databáze upcomingActivities:', err);
                      upcomingActivities = [];
                    }
                    
                    // Načíst kontakty pro výběr jména
                    db.all(
                      `SELECT * FROM contacts WHERE active = 1 ORDER BY display_name ASC`,
                      [],
                      (err, contacts) => {
                        if (err) {
                          console.error('Chyba databáze contacts:', err);
                          contacts = [];
                        }
                        
                        // Spočítat nové úkoly (neviděné zaměstnanci)
                        db.get(
                          `SELECT COUNT(*) as count
                           FROM tasks t
                           LEFT JOIN contacts c1 ON t.created_by = c1.name
                           LEFT JOIN contacts c2 ON t.assigned_to = c2.name
                           WHERE t.status = 'open' AND t.is_new = 1 
                           AND NOT (COALESCE(c1.role, '') = 'vedeni' AND COALESCE(c2.role, '') = 'vedeni')`,
                          [],
                          (err, result) => {
                            const newTasksCount = err ? 0 : result.count;
                            console.log('📊 Employee Dashboard - Nové úkoly (neviděné):', newTasksCount);
                            
                            // Spočítat nové zprávy
                            db.get(
                              `SELECT COUNT(*) as count
                               FROM messages m
                               WHERE m.status = 'active' AND m.is_new = 1`,
                              [],
                              (err, result) => {
                                const newMessagesCount = err ? 0 : result.count;
                                console.log('📊 Employee Dashboard - Nové zprávy (neviděné):', newMessagesCount);
                                
                                // Spočítat nové plánované aktivity
                                db.get(
                                  `SELECT COUNT(*) as count
                                   FROM planned_activities
                                   WHERE is_new = 1`,
                                  [],
                                  (err, result) => {
                                    const newActivitiesCount = err ? 0 : result.count;
                                    console.log('📊 Employee Dashboard - Nové plánované aktivity (neviděné):', newActivitiesCount);
                                    
                                    res.render('employee-board', { 
                                      tasks, 
                                      messages, 
                                      allActivities, 
                                      upcomingActivities, 
                                      newTasksCount, 
                                      newMessagesCount, 
                                      newActivitiesCount,
                                      contacts 
                                    });
                                  }
                                );
                              }
                            );
                          }
                        );
                      }
                    );
                  }
                );
              }
            );
          }
        );
      }
    );
  });

  // Employee Board - Úkoly
  router.get('/employee-board/tasks', (req, res) => {
    db.all(
      `SELECT t.*, 
        (SELECT COUNT(*) FROM task_responses WHERE task_id = t.id AND confirmed_by IS NULL) as unread_count
       FROM tasks t 
       LEFT JOIN contacts c1 ON t.created_by = c1.name
       LEFT JOIN contacts c2 ON t.assigned_to = c2.name
       WHERE NOT (COALESCE(c1.role, '') = 'vedeni' AND COALESCE(c2.role, '') = 'vedeni')
       ORDER BY 
         CASE WHEN t.status = 'open' THEN 0 ELSE 1 END,
         CASE WHEN t.priority = 'high' THEN 0 ELSE 1 END,
         CASE 
           WHEN t.due_date < date('now') THEN 0
           WHEN t.due_date = date('now') THEN 1
           WHEN t.due_date > date('now') THEN 2
           WHEN t.due_date IS NULL THEN 3
         END,
         CASE WHEN t.due_date IS NULL THEN t.created_at END DESC,
         t.due_date ASC`,
      [],
      (err, tasks) => {
        if (err) {
          console.error('Chyba databáze:', err);
          return res.status(500).send('Chyba databáze');
        }
        
        db.all(
          `SELECT * FROM planned_activities 
            WHERE status = 'planned'
            ORDER BY planned_date ASC
            LIMIT 10`,
          [],
          (err, activities) => {
            if (err) {
              console.error('Chyba databáze activities:', err);
              activities = [];
            }
            
            db.all(
              `SELECT * FROM contacts WHERE active = 1 ORDER BY display_name ASC`,
              [],
              (err, contacts) => {
                if (err) {
                  console.error('Chyba databáze contacts:', err);
                  contacts = [];
                }
                
                db.get(
                  `SELECT COUNT(*) as count
                   FROM tasks t
                   LEFT JOIN task_views tv ON t.id = tv.task_id AND tv.viewer_role = 'employee'
                   LEFT JOIN contacts c1 ON t.created_by = c1.name
                   LEFT JOIN contacts c2 ON t.assigned_to = c2.name
                   WHERE t.status = 'open' AND tv.id IS NULL
                   AND NOT (COALESCE(c1.role, '') = 'vedeni' AND COALESCE(c2.role, '') = 'vedeni')`,
                  [],
                  (err, result) => {
                    const newTasksCount = err ? 0 : result.count;
                    
                    res.render('employee-tasks', { tasks, plannedActivities: activities, newTasksCount, contacts });
                  }
                );
              }
            );
          }
        );
      }
    );
  });

  // Employee Board - Zprávy
  router.get('/employee-board/messages', (req, res) => {
    db.all(
      `SELECT m.*, 
        (SELECT COUNT(*) FROM message_responses WHERE message_id = m.id AND confirmed_by IS NULL) as unconfirmed_count
       FROM messages m 
       LEFT JOIN contacts c1 ON m.author = c1.name
       LEFT JOIN contacts c2 ON m.assigned_to = c2.name
       WHERE NOT (COALESCE(c1.role, '') = 'vedeni' AND COALESCE(c2.role, '') = 'vedeni')
       ORDER BY m.created_at DESC`,
      [],
      (err, messages) => {
        if (err) {
          console.error('Chyba databáze messages:', err);
          return res.status(500).send('Chyba databáze');
        }
        
        db.all(
          `SELECT * FROM contacts WHERE active = 1 ORDER BY display_name ASC`,
          [],
          (err, contacts) => {
            if (err) {
              console.error('Chyba databáze contacts:', err);
              contacts = [];
            }
            
            res.render('employee-messages', { messages, contacts });
          }
        );
      }
    );
  });

  // API endpoint pro nové plánované aktivity (employee board)
  router.get('/employee-board/planner/api/new', (req, res) => {
    db.all(
      `SELECT * FROM planned_activities 
       WHERE is_new = 1
       ORDER BY created_at DESC`,
      [],
      (err, activities) => {
        if (err) {
          console.error('Chyba při načítání nových aktivit (employee):', err);
          return res.status(500).json({ error: 'Chyba při načítání aktivit' });
        }
        res.json({ activities });
      }
    );
  });

  // Endpoint pro označení aktivity jako viděné (employee board)
  router.post('/employee-board/planner/:id/mark-viewed', (req, res) => {
    const activityId = req.params.id;
    
    db.run(
      `UPDATE planned_activities SET is_new = 0 WHERE id = ?`,
      [activityId],
      function(err) {
        if (err) {
          console.error('Chyba při označení aktivity (employee):', err);
          return res.status(500).json({ success: false, error: err.message });
        }
        
        console.log(`✅ Aktivita ${activityId} označena jako viděná (employee)`);
        res.json({ success: true });
      }
    );
  });

  // Employee Board - Plánovač
  router.get('/employee-board/planner', (req, res) => {
    db.all(
      `SELECT * FROM planned_activities ORDER BY planned_date ASC`,
      [],
      (err, activities) => {
        if (err) {
          console.error('Chyba databáze activities:', err);
          return res.status(500).send('Chyba databáze');
        }
        
        db.all(
          `SELECT * FROM contacts WHERE active = 1 ORDER BY display_name ASC`,
          [],
          (err, contacts) => {
            if (err) {
              console.error('Chyba databáze contacts:', err);
              contacts = [];
            }
            
            res.render('employee-planner', { activities, contacts });
          }
        );
      }
    );
  });

  // Stránka všech úkolů (nový view se dvěma sloupci)
  router.get('/tasks', (req, res) => {
    db.all(
      `SELECT t.*, 
        (SELECT COUNT(*) FROM task_responses WHERE task_id = t.id AND confirmed_by IS NULL) as unread_count
       FROM tasks t 
       ORDER BY 
         CASE WHEN t.status = 'open' THEN 0 ELSE 1 END,
         CASE WHEN t.priority = 'high' THEN 0 ELSE 1 END,
         CASE 
           WHEN t.due_date < date('now') THEN 0
           WHEN t.due_date = date('now') THEN 1
           WHEN t.due_date > date('now') THEN 2
           WHEN t.due_date IS NULL THEN 3
         END,
         CASE WHEN t.due_date IS NULL THEN t.created_at END DESC,
         t.due_date ASC`,
      [],
      (err, tasks) => {
        if (err) {
          console.error('Chyba databáze:', err);
          return res.status(500).send('Chyba databáze');
        }
        
        // Načíst plánované aktivity
        db.all(
          `SELECT * FROM planned_activities 
            WHERE status = 'planned'
            ORDER BY planned_date ASC
            LIMIT 10`,
          [],
          (err, activities) => {
            if (err) {
              console.error('Chyba databáze activities:', err);
              activities = [];
            }
            
            // Načíst kontakty pro výběr jména
            db.all(
              `SELECT * FROM contacts WHERE active = 1 ORDER BY display_name ASC`,
              [],
              (err, contacts) => {
                if (err) {
                  console.error('Chyba databáze contacts:', err);
                  contacts = [];
                }
                
                // Spočítat nové úkoly (neviděné managementem)
                db.get(
                  `SELECT COUNT(*) as count
                   FROM tasks t
                   LEFT JOIN task_views tv ON t.id = tv.task_id AND tv.viewer_role = 'management'
                   WHERE t.status = 'open' AND tv.id IS NULL`,
                  [],
                  (err, result) => {
                    const newTasksCount = err ? 0 : result.count;
                    
                    res.render('tasks', { tasks, plannedActivities: activities, newTasksCount, contacts });
                  }
                );
              }
            );
          }
        );
      }
    );
  });

  // Employee Dashboard - routes pro jednotlivé role
  router.get('/employee/:role?', (req, res) => {
    const role = req.params.role || req.query.role;
    
    if (!role) {
      // Zobrazit výběr role - přesměrovat na nástěnku
      return res.send(`
        <!DOCTYPE html>
        <html lang="cs">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Výběr role - Tenisová nástěnka</title>
          <link rel="stylesheet" href="/style.css">
        </head>
        <body>
          <div style="display: flex; justify-content: center; align-items: center; min-height: 100vh; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);">
            <div style="background: white; padding: 40px; border-radius: 20px; box-shadow: 0 20px 60px rgba(0,0,0,0.3); max-width: 500px; width: 90%;">
              <h1 style="text-align: center; color: #667eea; margin-bottom: 10px;">🎾 Tenisová nástěnka</h1>
              <p style="text-align: center; color: #666; margin-bottom: 30px;">Pro přístup k managementské nástěnce se přihlaste</p>
              <div style="display: grid; gap: 15px;">
                <a href="/login" style="display: block; padding: 20px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; text-decoration: none; border-radius: 12px; text-align: center; font-size: 1.1rem; font-weight: 600; box-shadow: 0 4px 15px rgba(102, 126, 234, 0.3); transition: transform 0.2s;">
                  🔐 Přihlásit se (Management)
                </a>
              </div>
            </div>          </div>
        </body>
        </html>
      `);
    }

    // Načíst úkoly pro konkrétní roli
    db.all(
      `SELECT * FROM tasks 
       ORDER BY 
         CASE WHEN status = 'open' THEN 0 ELSE 1 END,
         CASE WHEN priority = 'high' THEN 0 ELSE 1 END,
         CASE 
           WHEN due_date < date('now') THEN 0
           WHEN due_date = date('now') THEN 1
           WHEN due_date > date('now') THEN 2
           WHEN due_date IS NULL THEN 3
         END,
         CASE WHEN due_date IS NULL THEN created_at END DESC,
         due_date ASC`,
      [],
      (err, tasks) => {
        if (err) {
          console.error('Chyba databáze:', err);
          return res.status(500).send('Chyba databáze');
        }
        res.render('employee', { tasks, roleName: role });
      }
    );
  });

  // API endpoint pro získání posledního vytvořeného úkolu
  router.get('/api/tasks/latest', (req, res) => {
    db.get(
      `SELECT id, title, created_at FROM tasks ORDER BY created_at DESC LIMIT 1`,
      [],
      (err, task) => {
        if (err) {
          console.error('Chyba při načítání posledního úkolu:', err);
          return res.status(500).json({ error: 'Chyba databáze' });
        }
        if (!task) {
          return res.status(404).json({ error: 'Žádný úkol nenalezen' });
        }
        res.json(task);
      }
    );
  });

  // Přidání úkolu
  router.post('/add', upload.single('task_image'), (req, res) => {
    const { title, description, assigned_to, due_date, created_by, high_priority } = req.body;
    const imagePath = req.file ? '/uploads/' + req.file.filename : null;
    const priority = high_priority === 'high' ? 'high' : 'normal';

    if (!title) {
      return res.status(400).send('Název úkolu je povinný');
    }

    db.run(
      `INSERT INTO tasks (title, description, assigned_to, due_date, created_by, image_path, priority)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [title, description, assigned_to, due_date, created_by || 'Neznámý', imagePath, priority],
      function(err) {
        if (err) {
          console.error('Chyba při přidávání úkolu:', err);
          return res.status(500).send('Chyba při přidávání úkolu');
        }
        
        // Odeslání Telegram notifikace
        if (assigned_to && assigned_to !== 'Vedení') {
          // Pro "Vedení - Oski" extrahujeme "Oski"
          const assignedName = assigned_to.includes(' - ') 
            ? assigned_to.split(' - ')[1] 
            : assigned_to;
          
          telegramBot.notifyNewTask(
            assignedName,
            title,
            due_date,
            priority === 'high' ? 'vysoká' : 'střední'
          ).catch(error => {
            console.error('Chyba při odesílání Telegram notifikace:', error);
          });
        }
        
        res.redirect('/');
      }
    );
  });

  // Detail úkolu s historií a odpověďmi
  router.get('/task/:id', (req, res) => {
    const taskId = req.params.id;

    // Načíst úkol
    db.get('SELECT * FROM tasks WHERE id = ?', [taskId], (err, task) => {
      if (err || !task) {
        console.error('Chyba při načítání úkolu:', err);
        return res.status(404).send('Úkol nenalezen');
      }

      // Načíst historii úprav
      db.all(
        `SELECT * FROM task_edits WHERE task_id = ? ORDER BY edited_at DESC`,
        [taskId],
        (err, edits) => {
          if (err) {
            console.error('Chyba při načítání historie:', err);
            edits = [];
          }

          // Načíst odpovědi
          db.all(
            `SELECT * FROM task_responses WHERE task_id = ? ORDER BY created_at DESC`,
            [taskId],
            (err, responses) => {
              if (err) {
                console.error('Chyba při načítání odpovědí:', err);
                responses = [];
              }

              res.json({ task, edits, responses });
            }
          );
        }
      );
    });
  });

  // JSON API pro získání detailu úkolu (pro modal)
  router.get('/task/:id/json', (req, res) => {
    const taskId = req.params.id;

    db.get('SELECT * FROM tasks WHERE id = ?', [taskId], (err, task) => {
      if (err || !task) {
        console.error('Chyba při načítání úkolu:', err);
        return res.status(404).json({ error: 'Úkol nenalezen' });
      }

      // Načíst historii úprav
      db.all(
        `SELECT * FROM task_edits WHERE task_id = ? ORDER BY edited_at DESC`,
        [taskId],
        (err, edits) => {
          if (err) {
            console.error('Chyba při načítání historie:', err);
            edits = [];
          }

          // Načíst odpovědi
          db.all(
            `SELECT * FROM task_responses WHERE task_id = ? ORDER BY created_at DESC`,
            [taskId],
            (err, responses) => {
              if (err) {
                console.error('Chyba při načítání odpovědí:', err);
                responses = [];
              }

              res.json({ task, edits, responses });
            }
          );
        }
      );
    });
  });

  // Editace úkolu (pouze pro zadavatele)
  router.post('/edit/:id', (req, res) => {
    const taskId = req.params.id;
    const { title, description, assigned_to, due_date, edited_by, priority } = req.body;

    if (!title) {
      return res.status(400).send('Název úkolu je povinný');
    }

    // Priority: pokud je zaškrtnuto, nastaví se 'high', jinak 'normal'
    const taskPriority = priority === 'high' ? 'high' : 'normal';

    // Nejprve načíst původní hodnoty
    db.get('SELECT * FROM tasks WHERE id = ?', [taskId], (err, oldTask) => {
      if (err || !oldTask) {
        return res.status(404).send('Úkol nenalezen');
      }

      // Uložit historii změn (pouze pokud se něco změnilo)
      const hasChanges = 
        oldTask.title !== title ||
        oldTask.description !== description ||
        oldTask.assigned_to !== assigned_to ||
        oldTask.due_date !== due_date ||
        oldTask.priority !== taskPriority;

      if (hasChanges) {
        db.run(
          `INSERT INTO task_edits (task_id, edited_by, old_title, new_title, 
           old_description, new_description, old_assigned_to, new_assigned_to,
           old_due_date, new_due_date)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            taskId, edited_by || 'Neznámý',
            oldTask.title, title,
            oldTask.description, description,
            oldTask.assigned_to, assigned_to,
            oldTask.due_date, due_date
          ],
          (err) => {
            if (err) {
              console.error('Chyba při ukládání historie:', err);
            }
          }
        );
      }

      // Aktualizovat úkol včetně priority
      db.run(
        `UPDATE tasks SET title = ?, description = ?, assigned_to = ?, due_date = ?, priority = ?,
         last_edited_at = CURRENT_TIMESTAMP, last_edited_by = ?
         WHERE id = ?`,
        [title, description, assigned_to, due_date, taskPriority, edited_by || 'Neznámý', taskId],
        (err) => {
          if (err) {
            console.error('Chyba při aktualizaci úkolu:', err);
            return res.status(500).send('Chyba při aktualizaci úkolu');
          }
          res.redirect('/');
        }
      );
    });
  });

  // API endpoint pro získání dat úkolu (pro modal)
  router.get('/tasks/:id/data', (req, res) => {
    const taskId = req.params.id;
    
    db.get('SELECT * FROM tasks WHERE id = ?', [taskId], (err, task) => {
      if (err) {
        console.error('Chyba při načítání úkolu:', err);
        return res.status(500).json({ error: 'Chyba databáze' });
      }
      
      if (!task) {
        return res.status(404).json({ error: 'Úkol nenalezen' });
      }
      
      // Načíst odpovědi k úkolu
      db.all(
        `SELECT * FROM task_responses WHERE task_id = ? ORDER BY created_at DESC`,
        [taskId],
        (err, responses) => {
          if (err) {
            console.error('Chyba při načítání odpovědí:', err);
            responses = [];
          }
          
          res.json({ task, responses });
        }
      );
    });
  });

  // Označit odpovědi jako přečtené
  router.post('/task/:id/mark-read', (req, res) => {
    const taskId = req.params.id;
    
    db.run(
      `UPDATE task_responses SET is_read = 1 WHERE task_id = ? AND is_read = 0`,
      [taskId],
      (err) => {
        if (err) {
          console.error('Chyba při označování odpovědí:', err);
          return res.status(500).json({ error: 'Chyba při označování odpovědí' });
        }
        res.json({ success: true });
      }
    );
  });

  // Přidání odpovědi k úkolu (pro delegovaného)
  router.post('/task/:id/respond', (req, res) => {
    const taskId = req.params.id;
    const { response_text, response, author, addressed_to } = req.body;
    const responseText = response_text || response;

    console.log('📥 Received response request:', { taskId, responseText, author, addressed_to });

    if (!responseText) {
      console.error('❌ Missing response text');
      return res.status(400).json({ error: 'Text odpovědi je povinný' });
    }

    if (!author) {
      console.error('❌ Missing author');
      return res.status(400).json({ error: 'Jméno autora je povinné' });
    }

    db.run(
      `INSERT INTO task_responses (task_id, response_text, author, addressed_to)
       VALUES (?, ?, ?, ?)`,
      [taskId, responseText, author, addressed_to || null],
      (err) => {
        if (err) {
          console.error('❌ Chyba při přidávání odpovědi:', err);
          return res.status(500).json({ error: 'Chyba při přidávání odpovědi' });
        }
        
        console.log('✅ Response added successfully for task', taskId);
        
        // Pokud je požadavek z Fetch API (AJAX), vrátit JSON
        const acceptHeader = req.headers['accept'] || '';
        const isAjax = acceptHeader.includes('application/json') || 
                      req.headers['x-requested-with'] === 'XMLHttpRequest' ||
                      !req.headers['referer']; // Fetch nemá vždy referer
        
        if (isAjax) {
          return res.status(200).json({ success: true, message: 'Odpověď byla přidána' });
        }
        
        // Jinak přesměrovat zpět na původní stránku
        const referer = req.get('Referer') || '/';
        res.redirect(referer);
      }
    );
  });

  // Alias pro route /task/:id/response (pro AJAX)
  router.post('/task/:id/response', (req, res) => {
    req.params.id = req.params.id;
    return router.handle(Object.assign(req, { url: `/task/${req.params.id}/respond`, originalUrl: `/task/${req.params.id}/respond` }), res);
  });

  // Označení jako hotovo
  router.post('/done/:id', (req, res) => {
    const taskId = req.params.id;
    const completedBy = req.body.completed_by || 'Neznámý'; // V budoucnu z přihlášení

    // Nejdřív získat aktuální stav úkolu a zadavatele
    db.get(
      'SELECT status, created_by FROM tasks WHERE id = ?',
      [taskId],
      (err, task) => {
        if (err) {
          console.error('Chyba při načítání úkolu:', err);
          return res.status(500).send('Chyba při načítání úkolu');
        }

        const oldStatus = task.status;
        const newStatus = 'done';

        // Aktualizovat status
        db.run(
          `UPDATE tasks SET status = 'done', last_edited_at = CURRENT_TIMESTAMP, last_edited_by = ? WHERE id = ?`,
          [completedBy, taskId],
          (err) => {
            if (err) {
              console.error('Chyba při aktualizaci úkolu:', err);
              return res.status(500).send('Chyba při aktualizaci úkolu');
            }

            // Označit všechny odpovědi jako potvrzené (úkol byl dokončen)
            db.run(
              `UPDATE task_responses 
               SET is_read = 1, confirmed_by = ?, confirmed_at = CURRENT_TIMESTAMP
               WHERE task_id = ? AND confirmed_by IS NULL`,
              [completedBy, taskId],
              (err) => {
                if (err) {
                  console.error('Chyba při označování odpovědí:', err);
                }
              }
            );

            // Zaznamenat do historie - změna statusu na hotový
            db.run(
              `INSERT INTO task_edits (
                task_id, edited_by, edited_at,
                old_title, new_title,
                old_description, new_description,
                old_assigned_to, new_assigned_to,
                old_due_date, new_due_date
              ) VALUES (?, ?, CURRENT_TIMESTAMP, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                taskId,
                completedBy,
                `Status: ${oldStatus}`,
                `Status: ${newStatus}`,
                '', '', '', '', '', ''
              ],
              (err) => {
                if (err) {
                  console.error('Chyba při ukládání historie:', err);
                }
                // Vrátit se zpět na předchozí stránku místo vždy na hlavní
                const referer = req.get('Referer') || '/';
                res.redirect(referer);
              }
            );
          }
        );
      }
    );
  });

  // Vrátit úkol zpět jako nedokončený (pouze pro zadavatele)
  router.post('/reopen/:id', (req, res) => {
    const taskId = req.params.id;
    const reopenedBy = req.body.reopened_by || 'Neznámý'; // V budoucnu z přihlášení

    // Nejdřív získat aktuální stav a ověřit, že je to zadavatel
    db.get(
      'SELECT status, created_by FROM tasks WHERE id = ?',
      [taskId],
      (err, task) => {
        if (err) {
          console.error('Chyba při načítání úkolu:', err);
          return res.status(500).send('Chyba při načítání úkolu');
        }

        // Kontrola oprávnění - pouze zadavatel může vrátit úkol
        // V budoucnu přidat kontrolu přihlášeného uživatele
        // if (task.created_by !== req.user.name) {
        //   return res.status(403).send('Pouze zadavatel může vrátit úkol zpět');
        // }

        const oldStatus = task.status;
        const newStatus = 'open';

        // Aktualizovat status zpět na open (nedokončený)
        db.run(
          `UPDATE tasks SET status = 'open', last_edited_at = CURRENT_TIMESTAMP, last_edited_by = ? WHERE id = ?`,
          [reopenedBy, taskId],
          (err) => {
            if (err) {
              console.error('Chyba při aktualizaci úkolu:', err);
              return res.status(500).send('Chyba při aktualizaci úkolu');
            }

            // Zaznamenat do historie - změna statusu zpět na open
            db.run(
              `INSERT INTO task_edits (
                task_id, edited_by, edited_at,
                old_title, new_title,
                old_description, new_description,
                old_assigned_to, new_assigned_to,
                old_due_date, new_due_date
              ) VALUES (?, ?, CURRENT_TIMESTAMP, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                taskId,
                reopenedBy,
                `Status: ${oldStatus}`,
                `Status: ${newStatus}`,
                '', '', '', '', '', ''
              ],
              (err) => {
                if (err) {
                  console.error('Chyba při ukládání historie:', err);
                }
                // Vrátit se zpět na předchozí stránku místo vždy na hlavní
                const referer = req.get('Referer') || '/';
                res.redirect(referer);
              }
            );
          }
        );
      }
    );
  });

  // Editace úkolu - zobrazení formuláře
  router.get('/edit/:id', (req, res) => {
    const taskId = req.params.id;

    db.get(
      'SELECT * FROM tasks WHERE id = ?',
      [taskId],
      (err, task) => {
        if (err) {
          console.error('Chyba při načítání úkolu:', err);
          return res.status(500).send('Chyba při načítání úkolu');
        }
        if (!task) {
          return res.status(404).send('Úkol nenalezen');
        }
        res.render('task', { task, action: 'edit' });
      }
    );
  });

  // Smazání úkolu (pouze pro zadavatele)
  router.post('/delete/:id', (req, res) => {
    const taskId = req.params.id;
    
    // Poznámka: Pro produkční použití by zde měla být autentifikace
    // a kontrola oprávnění (pouze tvůrce úkolu může mazat)
    // Prozatím umožníme smazání všem pro testovací účely

    // Smazat souvisejí záznamy
    db.run('DELETE FROM task_edits WHERE task_id = ?', [taskId], (err) => {
      if (err) console.error('Chyba při mazání historie:', err);
    });

    db.run('DELETE FROM task_responses WHERE task_id = ?', [taskId], (err) => {
      if (err) console.error('Chyba při mazání odpovědí:', err);
    });

    db.run('DELETE FROM task_views WHERE task_id = ?', [taskId], (err) => {
      if (err) console.error('Chyba při mazání views:', err);
    });

    db.run('DELETE FROM tasks WHERE id = ?', [taskId], (err) => {
      if (err) {
        console.error('Chyba při mazání úkolu:', err);
        // Pokud je to AJAX požadavek, vrátit JSON
        if (req.xhr || req.headers.accept.indexOf('json') > -1) {
          return res.status(500).json({ success: false, message: 'Chyba při mazání úkolu' });
        }
        return res.status(500).send('Chyba při mazání úkolu');
      }
      
      // Pokud je to AJAX požadavek, vrátit JSON
      if (req.xhr || req.headers.accept.indexOf('json') > -1) {
        return res.json({ success: true, message: 'Úkol byl úspěšně odstraněn' });
      }
      
      const referer = req.get('referer') || '/';
      res.redirect(referer);
    });
  });

  // Soft delete - přesunout úkol do smazaných
  router.post('/soft-delete/:id', (req, res) => {
    const taskId = req.params.id;
    
    db.run(
      `UPDATE tasks SET status = 'deleted', last_edited_at = datetime('now') WHERE id = ?`,
      [taskId],
      function(err) {
        if (err) {
          console.error('Chyba při mazání úkolu:', err);
          return res.status(500).json({ success: false, error: err.message });
        }
        
        console.log(`🗑️ Úkol ${taskId} přesunut do smazaných`);
        res.json({ success: true });
      }
    );
  });

  // Obnovit smazaný úkol
  router.post('/restore/:id', (req, res) => {
    const taskId = req.params.id;
    
    db.run(
      `UPDATE tasks SET status = 'open', last_edited_at = datetime('now') WHERE id = ?`,
      [taskId],
      function(err) {
        if (err) {
          console.error('Chyba při obnovování úkolu:', err);
          return res.status(500).json({ success: false, error: err.message });
        }
        
        console.log(`↩️ Úkol ${taskId} obnoven`);
        res.json({ success: true });
      }
    );
  });

  // Trvale smazat úkol
  router.post('/permanently-delete/:id', (req, res) => {
    const taskId = req.params.id;
    
    // Nejprve smazat závislé záznamy
    db.run('DELETE FROM task_edits WHERE task_id = ?', [taskId], (err) => {
      if (err) console.error('Chyba při mazání task_edits:', err);
    });

    db.run('DELETE FROM task_responses WHERE task_id = ?', [taskId], (err) => {
      if (err) console.error('Chyba při mazání task_responses:', err);
    });

    db.run('DELETE FROM task_views WHERE task_id = ?', [taskId], (err) => {
      if (err) console.error('Chyba při mazání task_views:', err);
    });
    
    db.run(
      `DELETE FROM tasks WHERE id = ?`,
      [taskId],
      function(err) {
        if (err) {
          console.error('Chyba při trvalém mazání úkolu:', err);
          return res.status(500).json({ success: false, error: err.message });
        }
        
        console.log(`❌ Úkol ${taskId} trvale smazán`);
        res.json({ success: true });
      }
    );
  });

  // Filtrování úkolů podle role
  router.get('/filter/:role', (req, res) => {
    const role = req.params.role;
    
    // Pro Vedení zahrnout i podřízené (Vedení - Oski, Vedení - Kobřík)
    let query, params;
    if (role === 'Vedení') {
      query = `SELECT * FROM tasks 
               WHERE (assigned_to = ? OR assigned_to LIKE 'Vedení - %') 
               ORDER BY 
                 CASE WHEN status = 'open' THEN 0 ELSE 1 END,
                 CASE WHEN priority = 'high' THEN 0 ELSE 1 END,
                 CASE 
                   WHEN due_date < date('now') THEN 0
                   WHEN due_date = date('now') THEN 1
                   WHEN due_date > date('now') THEN 2
                   WHEN due_date IS NULL THEN 3
                 END,
                 CASE WHEN due_date IS NULL THEN created_at END DESC,
                 due_date ASC`;
      params = [role];
    } else {
      query = `SELECT * FROM tasks 
               WHERE assigned_to = ? 
               ORDER BY 
                 CASE WHEN status = 'open' THEN 0 ELSE 1 END,
                 CASE WHEN priority = 'high' THEN 0 ELSE 1 END,
                 CASE 
                   WHEN due_date < date('now') THEN 0
                   WHEN due_date = date('now') THEN 1
                   WHEN due_date > date('now') THEN 2
                   WHEN due_date IS NULL THEN 3
                 END,
                 CASE WHEN due_date IS NULL THEN created_at END DESC,
                 due_date ASC`;
      params = [role];
    }

    db.all(
      query,
      params,
      (err, tasks) => {
        if (err) {
          console.error('Chyba databáze:', err);
          return res.status(500).send('Chyba databáze');
        }
        
        // Načíst vzkazy
        db.all(
          `SELECT m.*, 
            (SELECT COUNT(*) FROM message_comments WHERE message_id = m.id) as comment_count
           FROM messages m 
           ORDER BY 
             CASE WHEN m.status = 'active' THEN 0 ELSE 1 END,
             m.created_at DESC
           LIMIT 10`,
          [],
          (err, messages) => {
            if (err) {
              console.error('Chyba databáze messages:', err);
              messages = [];
            }
            
            // Načíst plánované aktivity
            db.all(
              `SELECT * FROM planned_activities 
               WHERE status = 'planned'
               ORDER BY planned_date ASC
               LIMIT 10`,
              [],
              (err, activities) => {
                if (err) {
                  console.error('Chyba databáze activities:', err);
                  activities = [];
                }
                
                // Spočítat nové úkoly (mladší než 24 hodin) - VŠECHNY úkoly včetně Vedení
                const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
                const newTasksCount = tasks.filter(t => t.status === 'open' && t.created_at > oneDayAgo && (!t.unread_count || t.unread_count === 0)).length;
                
                res.render('index', { tasks, messages, activities, activeFilter: role, newTasksCount });
              }
            );
          }
        );
      }
    );
  });

  // Potvrzení přečtení konkrétní odpovědi
  router.post('/task/response/:id/confirm', (req, res) => {
    const responseId = req.params.id;
    const { confirmed_by } = req.body;

    if (!confirmed_by) {
      return res.status(400).json({ error: 'Jméno je povinné pro potvrzení' });
    }

    const confirmedAt = new Date().toISOString();

    db.run(
      `UPDATE task_responses 
       SET is_read = 1, confirmed_by = ?, confirmed_at = ?
       WHERE id = ?`,
      [confirmed_by, confirmedAt, responseId],
      (err) => {
        if (err) {
          console.error('Chyba při potvrzování odpovědi:', err);
          return res.status(500).json({ error: 'Chyba při potvrzování odpovědi' });
        }
        res.json({ success: true });
      }
    );
  });

  // Endpoint pro označení úkolu jako viděného (pro notifikace)
  router.post('/task/:id/mark-viewed', (req, res) => {
    const taskId = req.params.id;

    // Označíme úkol jako viděný pro OBĚ role najednou - synchronizace mezi nástěnkami
    db.serialize(() => {
      db.run(
        `INSERT OR REPLACE INTO task_views (task_id, viewer_role, viewed_at)
         VALUES (?, 'management', CURRENT_TIMESTAMP)`,
        [taskId],
        (err) => {
          if (err) {
            console.error('Chyba při označování úkolu pro management:', err);
          }
        }
      );
      
      db.run(
        `INSERT OR REPLACE INTO task_views (task_id, viewer_role, viewed_at)
         VALUES (?, 'employee', CURRENT_TIMESTAMP)`,
        [taskId],
        (err) => {
          if (err) {
            console.error('Chyba při označování úkolu pro employee:', err);
            return res.status(500).json({ error: 'Chyba při označování úkolu' });
          }
          res.json({ success: true });
        }
      );
    });
  });

  // Endpoint pro získání nových úkolů (neviděných)
  router.get('/new-tasks/:role', (req, res) => {
    const role = req.params.role;
    
    let query = `
      SELECT t.*, 
        (SELECT COUNT(*) FROM task_responses WHERE task_id = t.id AND confirmed_by IS NULL) as unread_count
      FROM tasks t
      LEFT JOIN task_views tv ON t.id = tv.task_id AND tv.viewer_role = ?
      WHERE t.status = 'open' 
        AND tv.id IS NULL
    `;
    
    const params = [role];
    
    // Pro zaměstnance filtrovat úkoly vedení
    if (role === 'employee') {
      query += ` AND (t.assigned_to IS NULL OR t.assigned_to NOT LIKE 'Vedení%')`;
    }
    
    query += ` ORDER BY t.created_at DESC`;
    
    db.all(query, params, (err, tasks) => {
      if (err) {
        console.error('Chyba při načítání nových úkolů:', err);
        return res.status(500).json({ error: 'Chyba při načítání úkolů' });
      }
      res.json({ tasks, count: tasks.length });
    });
  });

  // Endpoint pro načtení nových úkolů
  router.get('/api/new', (req, res) => {
    db.all(
      `SELECT * FROM tasks 
       WHERE status = 'open' AND is_new = 1
       ORDER BY created_at DESC`,
      [],
      (err, tasks) => {
        if (err) {
          console.error('Chyba při načítání nových úkolů:', err);
          return res.status(500).json({ error: 'Chyba při načítání úkolů' });
        }
        res.json({ tasks });
      }
    );
  });

  // Endpoint pro označení úkolu jako viděného
  router.post('/:id/mark-viewed', (req, res) => {
    const taskId = req.params.id;
    
    db.run(
      `UPDATE tasks SET is_new = 0 WHERE id = ?`,
      [taskId],
      function(err) {
        if (err) {
          console.error('Chyba při označení úkolu:', err);
          return res.status(500).json({ success: false, error: err.message });
        }
        
        console.log(`✅ Úkol ${taskId} označen jako viděný`);
        res.json({ success: true });
      }
    );
  });

  return router;
};
