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
  
  // Přehled zpráv
  router.get('/', (req, res) => {
    // Načíst zprávy s počtem nepotvrzených odpovědí
    db.all(
      `SELECT m.*,
        (SELECT COUNT(*) FROM message_responses WHERE message_id = m.id AND confirmed_by IS NULL) as unconfirmed_count
       FROM messages m 
       ORDER BY 
         CASE WHEN m.status = 'active' THEN 0 ELSE 1 END,
         m.created_at DESC`,
      [],
      (err, messages) => {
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
                
                // Spočítat nové zprávy
                db.get(
                  `SELECT COUNT(*) as count
                   FROM messages
                   WHERE status = 'active'`,
                  [],
                  (err, result) => {
                    const newMessagesCount = err ? 0 : result.count;
                    console.log('📊 Messages Dashboard - Aktivní zprávy:', newMessagesCount);
                    
                    res.render('messages-view', { 
                      messages, 
                      plannedActivities: activities, 
                      newMessagesCount,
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
  });

  // Stránka všech úkolů (nový view se dvěma sloupci)
  router.get('/tasks', (req, res) => {
    db.all(
      `SELECT t.*, 
        (SELECT COUNT(*) FROM message_responses WHERE task_id = t.id AND confirmed_by IS NULL) as unread_count
       FROM messages t 
       ORDER BY status, due_date`,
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
            
            // Spočítat nové úkoly (neviděné managementem)
            db.get(
              `SELECT COUNT(*) as count
               FROM messages t
               LEFT JOIN message_views tv ON t.id = tv.task_id AND tv.viewer_role = 'management'
               WHERE t.status = 'open' AND tv.id IS NULL`,
              [],
              (err, result) => {
                const newTasksCount = err ? 0 : result.count;
                
                res.render('tasks-view', { tasks, plannedActivities: activities, newTasksCount });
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
              <p style="text-align: center; color: #666; margin-bottom: 30px;">Vyberte svou roli pro zobrazení úkolů</p>
              <div style="display: grid; gap: 15px;">
                <a href="/employee-board" style="display: block; padding: 20px; background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%); color: white; text-decoration: none; border-radius: 12px; text-align: center; font-size: 1.1rem; font-weight: 600; box-shadow: 0 4px 15px rgba(240, 147, 251, 0.3); transition: transform 0.2s;">
                  📰 Informační nástěnka (pro všechny)
                </a>
                <div style="margin: 10px 0; text-align: center; color: #999; font-size: 0.875rem;">nebo zobrazit pouze své úkoly:</div>
                <a href="/employee/Trenér" style="display: block; padding: 20px; background: linear-gradient(135deg, #11998e 0%, #38ef7d 100%); color: white; text-decoration: none; border-radius: 12px; text-align: center; font-size: 1.1rem; font-weight: 600; box-shadow: 0 4px 15px rgba(17, 153, 142, 0.3); transition: transform 0.2s;">
                  🎓 Trenér
                </a>
                <a href="/employee/Recepce" style="display: block; padding: 20px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; text-decoration: none; border-radius: 12px; text-align: center; font-size: 1.1rem; font-weight: 600; box-shadow: 0 4px 15px rgba(102, 126, 234, 0.3); transition: transform 0.2s;">
                  📞 Recepce
                </a>
                <a href="/employee/Správa" style="display: block; padding: 20px; background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%); color: white; text-decoration: none; border-radius: 12px; text-align: center; font-size: 1.1rem; font-weight: 600; box-shadow: 0 4px 15px rgba(79, 172, 254, 0.3); transition: transform 0.2s;">
                  ⚙️ Správa
                </a>
                <a href="/employee/Úklid" style="display: block; padding: 20px; background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%); color: white; text-decoration: none; border-radius: 12px; text-align: center; font-size: 1.1rem; font-weight: 600; box-shadow: 0 4px 15px rgba(67, 233, 123, 0.3); transition: transform 0.2s;">
                  🧹 Úklid
                </a>
              </div>
              <div style="margin-top: 30px; text-align: center;">
                <a href="/" style="color: #667eea; text-decoration: none; font-weight: 600;">← Zpět na hlavní dashboard</a>
              </div>
            </div>
          </div>
        </body>
        </html>
      `);
    }

    // Načíst úkoly pro konkrétní roli
    db.all(
      'SELECT * FROM messages ORDER BY status, due_date',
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

  // Zobrazení všech úkolů
  router.get('/tasks', (req, res) => {
    db.all(
      'SELECT * FROM messages ORDER BY status, due_date',
      [],
      (err, tasks) => {
        if (err) {
          console.error('Chyba databáze:', err);
          return res.status(500).send('Chyba databáze');
        }
        res.render('tasks', { tasks });
      }
    );
  });

  // Employee Board - Informační nástěnka pro zaměstnance
  router.get('/employee-board', (req, res) => {
    db.all(
      `SELECT t.*, 
        (SELECT COUNT(*) FROM message_responses WHERE task_id = t.id AND confirmed_by IS NULL) as unread_count
       FROM messages t 
       WHERE status = 'open'
       AND (assigned_to IS NULL OR (assigned_to NOT LIKE 'Vedení%'))
       ORDER BY due_date ASC, created_at DESC`,
      [], 
      (err, tasks) => {
        if (err) {
          console.error('Chyba databáze tasks:', err);
          tasks = [];
        }

        // Spočítat nové úkoly (neviděné zaměstnanci)
        db.get(
          `SELECT COUNT(*) as count
           FROM messages t
           LEFT JOIN message_views tv ON t.id = tv.task_id AND tv.viewer_role = 'employee'
           WHERE t.status = 'open' 
             AND tv.id IS NULL
             AND (t.assigned_to IS NULL OR t.assigned_to NOT LIKE 'Vedení%')`,
          [],
          (err, result) => {
            const newTasksCount = err ? 0 : result.count;
            console.log('📊 Employee Board - Nové úkoly (neviděné):', newTasksCount);

            db.all(
              `SELECT * FROM planned_activities 
                WHERE status = 'planned'
                ORDER BY planned_date ASC`,
              [],
              (err, activities) => {
                if (err) {
                  console.error('Chyba databáze activities:', err);
                  activities = [];
                }

                res.render('employee-board', { 
                  openTasks: tasks, 
                  plannedActivities: activities,
                  newTasksCount,
                  today: new Date().toISOString().split('T')[0]
                });
              }
            );
          }
        );
      }
    );
  });

  // Employee Board - Filtrování podle role (bez úkolů vedení)
  router.get('/employee-board/filter/:role', (req, res) => {
    const role = req.params.role;
    
    db.all(
      `SELECT t.*, 
        (SELECT COUNT(*) FROM message_responses WHERE task_id = t.id AND confirmed_by IS NULL) as unread_count
       FROM messages t 
       WHERE status = 'open'
       AND assigned_to = ?
       AND (assigned_to NOT LIKE 'Vedení%')
       ORDER BY due_date ASC, created_at DESC`,
      [role],
      (err, tasks) => {
        if (err) {
          console.error('Chyba databáze tasks:', err);
          tasks = [];
        }

        db.all(
          `SELECT m.*, 
            (SELECT COUNT(*) FROM message_comments WHERE message_id = m.id) as comment_count,
            (SELECT COUNT(*) FROM message_comments WHERE message_id = m.id AND confirmed_by IS NULL) as unread_comment_count
           FROM messages m 
           WHERE 1=1
           ORDER BY 
             CASE WHEN m.status = 'active' THEN 0 ELSE 1 END,
             m.created_at DESC`,
          [],
          (err, messages) => {
            if (err) {
              console.error('Chyba databáze messages:', err);
              messages = [];
            }

            db.all(
              `SELECT * FROM planned_activities 
               WHERE status = 'planned'
               ORDER BY planned_date ASC`,
              [],
              (err, activities) => {
                if (err) {
                  console.error('Chyba databáze activities:', err);
                  activities = [];
                }

                // Rozdělení zpráv na aktivní a vyřízené
                const activeMessages = messages.filter(m => m.status === 'active');
                const resolvedMessages = messages.filter(m => m.status === 'resolved');
                
                // Spočítat nové úkoly (mladší než 24 hodin)
                const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
                const newTasksCount = tasks.filter(t => t.created_at > oneDayAgo && t.unread_count === 0).length;

                res.render('employee-board', { 
                  openTasks: tasks, 
                  activeMessages,
                  resolvedMessages,
                  plannedActivities: activities,
                  activeFilter: role,
                  newTasksCount,
                  today: new Date().toISOString().split('T')[0]
                });
              }
            );
          }
        );
      }
    );
  });

  // Employee Board - Stránka všech úkolů (bez úkolů vedení)
  router.get('/employee-board/tasks', (req, res) => {
    db.all(
      `SELECT t.*, 
        (SELECT COUNT(*) FROM message_responses WHERE task_id = t.id AND confirmed_by IS NULL) as unread_count
       FROM messages t 
       WHERE (assigned_to IS NULL OR (assigned_to NOT LIKE 'Vedení%'))
       ORDER BY status, due_date ASC, created_at DESC`,
      [],
      (err, tasks) => {
        if (err) {
          console.error('Chyba databáze tasks:', err);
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
                
                res.render('employee-tasks-view', { tasks, messages, plannedActivities: activities });
              }
            );
          }
        );
      }
    );
  });

  // Přidání zprávy
  router.post('/add', (req, res) => {
    console.log('📥 Přijatá data pro novou zprávu:', req.body);
    const { title, description, assigned_to, due_date, created_by } = req.body;

    if (!title) {
      console.error('❌ Chybí název zprávy');
      return res.status(400).send('Název zprávy je povinný');
    }
    
    console.log('💾 Ukládám zprávu:', { title, description, author: created_by || 'Anonymní', assigned_to });

    db.run(
      `INSERT INTO messages (title, description, author, assigned_to, status, created_at)
       VALUES (?, ?, ?, ?, 'active', datetime('now'))`,
      [title, description || null, created_by || 'Anonymní', assigned_to || null],
      function(err) {
        if (err) {
          console.error('❌ Chyba při přidávání zprávy:', err);
          return res.status(500).send('Chyba při přidávání zprávy');
        }
        
        console.log('✅ Zpráva přidána, ID:', this.lastID);
        res.redirect('/');
      }
    );
  });

  // Detail úkolu s historií a odpověďmi
  router.get('/task/:id', (req, res) => {
    const taskId = req.params.id;

    // Načíst úkol
    db.get('SELECT * FROM messages WHERE id = ?', [taskId], (err, task) => {
      if (err || !task) {
        console.error('Chyba při načítání úkolu:', err);
        return res.status(404).send('Úkol nenalezen');
      }

      // Načíst historii úprav
      db.all(
        `SELECT * FROM message_edits WHERE task_id = ? ORDER BY edited_at DESC`,
        [taskId],
        (err, edits) => {
          if (err) {
            console.error('Chyba při načítání historie:', err);
            edits = [];
          }

          // Načíst odpovědi
          db.all(
            `SELECT * FROM message_responses WHERE task_id = ? ORDER BY created_at DESC`,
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

    db.get('SELECT * FROM messages WHERE id = ?', [taskId], (err, task) => {
      if (err || !task) {
        console.error('Chyba při načítání úkolu:', err);
        return res.status(404).json({ error: 'Úkol nenalezen' });
      }

      // Načíst historii úprav
      db.all(
        `SELECT * FROM message_edits WHERE task_id = ? ORDER BY edited_at DESC`,
        [taskId],
        (err, edits) => {
          if (err) {
            console.error('Chyba při načítání historie:', err);
            edits = [];
          }

          // Načíst odpovědi
          db.all(
            `SELECT * FROM message_responses WHERE task_id = ? ORDER BY created_at DESC`,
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
    db.get('SELECT * FROM messages WHERE id = ?', [taskId], (err, oldTask) => {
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
          `INSERT INTO message_edits (task_id, edited_by, old_title, new_title, 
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
    
    db.get('SELECT * FROM messages WHERE id = ?', [taskId], (err, task) => {
      if (err) {
        console.error('Chyba při načítání úkolu:', err);
        return res.status(500).json({ error: 'Chyba databáze' });
      }
      
      if (!task) {
        return res.status(404).json({ error: 'Úkol nenalezen' });
      }
      
      // Načíst odpovědi k úkolu
      db.all(
        `SELECT * FROM message_responses WHERE task_id = ? ORDER BY created_at DESC`,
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
      `UPDATE message_responses SET is_read = 1 WHERE task_id = ? AND is_read = 0`,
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
      `INSERT INTO message_responses (task_id, response_text, author, addressed_to)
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
        if (referer.includes('/employee-board')) {
          res.redirect('/employee-board');
        } else {
          res.redirect('/');
        }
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
      'SELECT status, created_by FROM messages WHERE id = ?',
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
              `UPDATE message_responses 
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
              `INSERT INTO message_edits (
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
      'SELECT status, created_by FROM messages WHERE id = ?',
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
              `INSERT INTO message_edits (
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
      'SELECT * FROM messages WHERE id = ?',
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
    db.run('DELETE FROM message_edits WHERE task_id = ?', [taskId], (err) => {
      if (err) console.error('Chyba při mazání historie:', err);
    });

    db.run('DELETE FROM message_responses WHERE task_id = ?', [taskId], (err) => {
      if (err) console.error('Chyba při mazání odpovědí:', err);
    });

    db.run('DELETE FROM messages WHERE id = ?', [taskId], (err) => {
      if (err) {
        console.error('Chyba při mazání úkolu:', err);
        return res.status(500).send('Chyba při mazání úkolu');
      }
      
      const referer = req.get('referer') || '/';
      res.redirect(referer);
    });
  });

  // Filtrování úkolů podle role
  router.get('/filter/:role', (req, res) => {
    const role = req.params.role;
    
    // Pro Vedení zahrnout i podřízené (Vedení - Oski, Vedení - Kobřík)
    let query, params;
    if (role === 'Vedení') {
      query = "SELECT * FROM messages WHERE (assigned_to = ? OR assigned_to LIKE 'Vedení - %') ORDER BY status, due_date";
      params = [role];
    } else {
      query = 'SELECT * FROM messages WHERE assigned_to = ? ORDER BY status, due_date';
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
      `UPDATE message_responses 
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
        `INSERT OR REPLACE INTO message_views (task_id, viewer_role, viewed_at)
         VALUES (?, 'management', CURRENT_TIMESTAMP)`,
        [taskId],
        (err) => {
          if (err) {
            console.error('Chyba při označování úkolu pro management:', err);
          }
        }
      );
      
      db.run(
        `INSERT OR REPLACE INTO message_views (task_id, viewer_role, viewed_at)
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
        (SELECT COUNT(*) FROM message_responses WHERE task_id = t.id AND confirmed_by IS NULL) as unread_count
      FROM messages t
      LEFT JOIN message_views tv ON t.id = tv.task_id AND tv.viewer_role = ?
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

  // Vyřešit zprávu
  router.post('/:id/resolve', (req, res) => {
    const messageId = req.params.id;
    const resolvedBy = req.body.resolved_by || 'Management'; // Z frontend nebo session
    
    db.run(
      `UPDATE messages 
       SET status = 'resolved', 
           resolved_at = datetime('now'),
           resolved_by = ?
       WHERE id = ?`,
      [resolvedBy, messageId],
      function(err) {
        if (err) {
          console.error('Chyba při vyřešení zprávy:', err);
          return res.status(500).json({ success: false, error: err.message });
        }
        
        console.log(`✅ Zpráva ${messageId} vyřešena`);
        res.json({ success: true });
      }
    );
  });

  // Obnovit zprávu zpět do aktivních
  router.post('/:id/restore', (req, res) => {
    const messageId = req.params.id;
    
    db.run(
      `UPDATE messages 
       SET status = 'active', 
           resolved_at = NULL,
           resolved_by = NULL
       WHERE id = ?`,
      [messageId],
      function(err) {
        if (err) {
          console.error('Chyba při obnovení zprávy:', err);
          return res.status(500).json({ success: false, error: err.message });
        }
        
        console.log(`↩️ Zpráva ${messageId} obnovena`);
        res.json({ success: true });
      }
    );
  });

  // Smazat zprávu
  router.post('/:id/delete', (req, res) => {
    const messageId = req.params.id;
    
    db.run(
      `UPDATE messages SET status = 'deleted', last_edited_at = datetime('now') WHERE id = ?`,
      [messageId],
      function(err) {
        if (err) {
          console.error('Chyba při mazání zprávy:', err);
          return res.status(500).json({ success: false, error: err.message });
        }
        
        console.log(`🗑️ Zpráva ${messageId} přesunuta do smazaných`);
        res.json({ success: true });
      }
    );
  });

  // Obnovit smazanou zprávu
  router.post('/restore/:id', (req, res) => {
    const messageId = req.params.id;
    
    db.run(
      `UPDATE messages SET status = 'active', last_edited_at = datetime('now') WHERE id = ?`,
      [messageId],
      function(err) {
        if (err) {
          console.error('Chyba při obnovování zprávy:', err);
          return res.status(500).json({ success: false, error: err.message });
        }
        
        console.log(`↩️ Zpráva ${messageId} obnovena`);
        res.json({ success: true });
      }
    );
  });

  // Trvale smazat zprávu
  router.post('/permanently-delete/:id', (req, res) => {
    const messageId = req.params.id;
    
    // Nejprve smazat závislé záznamy
    db.run('DELETE FROM message_edits WHERE task_id = ?', [messageId], (err) => {
      if (err) console.error('Chyba při mazání message_edits:', err);
    });
    
    db.run('DELETE FROM message_responses WHERE task_id = ?', [messageId], (err) => {
      if (err) console.error('Chyba při mazání message_responses:', err);
    });
    
    db.run(
      `DELETE FROM messages WHERE id = ?`,
      [messageId],
      function(err) {
        if (err) {
          console.error('Chyba při trvalém mazání zprávy:', err);
          return res.status(500).json({ success: false, error: err.message });
        }
        
        console.log(`❌ Zpráva ${messageId} trvale smazána`);
        res.json({ success: true });
      }
    );
  });

  // JSON endpoint pro detail zprávy
  router.get('/:id/json', (req, res) => {
    const messageId = req.params.id;

    // Načíst zprávu
    db.get('SELECT * FROM messages WHERE id = ?', [messageId], (err, message) => {
      if (err || !message) {
        console.error('Chyba při načítání zprávy:', err);
        return res.status(404).json({ error: 'Zpráva nenalezena' });
      }

      // Načíst odpovědi (pokud existuje tabulka message_responses)
      db.all(
        `SELECT * FROM message_responses WHERE message_id = ? ORDER BY created_at ASC`,
        [messageId],
        (err, responses) => {
          if (err) {
            console.error('Chyba při načítání odpovědí:', err);
            responses = [];
          }

          res.json({
            message: message,
            responses: responses
          });
        }
      );
    });
  });

  // Přidat odpověď na zprávu
  router.post('/:id/respond', (req, res) => {
    const messageId = req.params.id;
    const { response, author, addressed_to } = req.body;

    console.log('📥 Přidávám odpověď:', { messageId, response, author, addressed_to });

    if (!response || !author) {
      console.error('❌ Chybí response nebo author');
      return res.status(400).send('Odpověď a jméno jsou povinné');
    }

    // Přidat odpověď přímo (tabulka již existuje)
    db.run(
      `INSERT INTO message_responses (message_id, response_text, author, addressed_to, created_at)
       VALUES (?, ?, ?, ?, datetime('now'))`,
      [messageId, response, author, addressed_to || null],
      function(err) {
        if (err) {
          console.error('❌ Chyba při přidávání odpovědi:', err);
          return res.status(500).send('Chyba při přidávání odpovědi');
        }

        console.log(`✅ Odpověď přidána ke zprávě ${messageId}, ID odpovědi: ${this.lastID}`);
        res.json({ success: true });
      }
    );
  });

  // Označit všechny odpovědi zprávy jako přečtené
  router.post('/:id/mark-read', (req, res) => {
    const messageId = req.params.id;
    
    db.run(
      `UPDATE message_responses SET is_read = 1 WHERE message_id = ? AND is_read = 0`,
      [messageId],
      function(err) {
        if (err) {
          console.error('❌ Chyba při označování odpovědí jako přečtených:', err);
          return res.status(500).json({ error: 'Chyba databáze' });
        }
        
        console.log(`✅ Označeno ${this.changes} odpovědí zprávy ${messageId} jako přečtených`);
        res.json({ success: true, marked: this.changes });
      }
    );
  });

  // Potvrdit přečtení odpovědi na zprávu
  router.post('/response/:id/confirm', (req, res) => {
    const responseId = req.params.id;
    const { confirmed_by } = req.body;

    if (!confirmed_by) {
      return res.status(400).json({ error: 'Jméno je povinné pro potvrzení' });
    }

    const confirmedAt = new Date().toISOString();

    db.run(
      `UPDATE message_responses 
       SET confirmed_by = ?, confirmed_at = ?
       WHERE id = ?`,
      [confirmed_by, confirmedAt, responseId],
      function(err) {
        if (err) {
          console.error('❌ Chyba při potvrzování odpovědi:', err);
          return res.status(500).json({ error: 'Chyba při potvrzování odpovědi' });
        }
        console.log(`✅ Odpověď ${responseId} potvrzena uživatelem ${confirmed_by}`);
        res.json({ success: true });
      }
    );
  });

  // Endpoint pro načtení nových zpráv
  router.get('/api/new', (req, res) => {
    db.all(
      `SELECT * FROM messages 
       WHERE status = 'active' AND is_new = 1
       ORDER BY created_at DESC`,
      [],
      (err, messages) => {
        if (err) {
          console.error('Chyba při načítání nových zpráv:', err);
          return res.status(500).json({ error: 'Chyba při načítání zpráv' });
        }
        res.json({ messages });
      }
    );
  });

  // Endpoint pro označení zprávy jako viděné
  router.post('/:id/mark-viewed', (req, res) => {
    const messageId = req.params.id;
    
    db.run(
      `UPDATE messages SET is_new = 0 WHERE id = ?`,
      [messageId],
      function(err) {
        if (err) {
          console.error('Chyba při označení zprávy:', err);
          return res.status(500).json({ success: false, error: err.message });
        }
        
        console.log(`✅ Zpráva ${messageId} označena jako viděná`);
        res.json({ success: true });
      }
    );
  });

  return router;
};
