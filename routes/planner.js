const express = require('express');
const router = express.Router();

// Export router funkce, která přijme db instanci
module.exports = (db) => {
  
  // Zobrazení plánovače
  router.get('/planner', (req, res) => {
    db.all(
      `SELECT * FROM planned_activities 
       ORDER BY 
         CASE WHEN status = 'planned' THEN 0 ELSE 1 END,
         planned_date ASC`,
      [],
      (err, activities) => {
        if (err) {
          console.error('Chyba databáze:', err);
          return res.status(500).send('Chyba databáze');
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
            
            res.render('planner', { activities, contacts });
          }
        );
      }
    );
  });

  // Endpoint pro načtení nových plánovaných aktivit
  router.get('/planner/api/new', (req, res) => {
    db.all(
      `SELECT * FROM planned_activities 
       WHERE is_new = 1
       ORDER BY created_at DESC`,
      [],
      (err, activities) => {
        if (err) {
          console.error('Chyba při načítání nových aktivit:', err);
          return res.status(500).json({ error: 'Chyba při načítání aktivit' });
        }
        res.json({ activities });
      }
    );
  });

  // Přidání nové aktivity
  router.post('/planner/add', (req, res) => {
    const { title, description, planned_date, assigned_to } = req.body;

    if (!title || !planned_date) {
      return res.status(400).send('Název a datum jsou povinné');
    }

    db.run(
      `INSERT INTO planned_activities (title, description, planned_date, assigned_to)
       VALUES (?, ?, ?, ?)`,
      [title, description, planned_date, assigned_to || null],
      (err) => {
        if (err) {
          console.error('Chyba při přidávání aktivity:', err);
          return res.status(500).send('Chyba při přidávání aktivity');
        }
        res.redirect('/planner');
      }
    );
  });

  // Označení aktivity jako dokončené
  router.post('/planner/:id/complete', (req, res) => {
    const activityId = req.params.id;
    const { completed_by } = req.body;

    db.run(
      `UPDATE planned_activities 
       SET status = 'completed', 
           completed_at = CURRENT_TIMESTAMP,
           completed_by = ?
       WHERE id = ?`,
      [completed_by || 'Anonymní', activityId],
      (err) => {
        if (err) {
          console.error('Chyba při dokončování aktivity:', err);
          return res.status(500).send('Chyba při dokončování aktivity');
        }
        res.redirect('/planner');
      }
    );
  });

  // Znovu otevřít aktivitu
  router.post('/planner/:id/reopen', (req, res) => {
    const activityId = req.params.id;

    db.run(
      `UPDATE planned_activities 
       SET status = 'planned', 
           completed_at = NULL,
           completed_by = NULL
       WHERE id = ?`,
      [activityId],
      (err) => {
        if (err) {
          console.error('Chyba při otevírání aktivity:', err);
          return res.status(500).send('Chyba při otevírání aktivity');
        }
        res.redirect('/planner');
      }
    );
  });

  // Přiřazení aktivity někomu
  router.post('/planner/:id/assign', (req, res) => {
    const activityId = req.params.id;
    const { assigned_to } = req.body;

    db.run(
      `UPDATE planned_activities 
       SET assigned_to = ?
       WHERE id = ?`,
      [assigned_to, activityId],
      (err) => {
        if (err) {
          console.error('Chyba při přiřazování aktivity:', err);
          return res.status(500).send('Chyba při přiřazování aktivity');
        }
        res.redirect('/planner');
      }
    );
  });

  // Smazání aktivity
  router.post('/planner/:id/delete', (req, res) => {
    const activityId = req.params.id;

    db.run(
      'DELETE FROM planned_activities WHERE id = ?',
      [activityId],
      (err) => {
        if (err) {
          console.error('Chyba při mazání aktivity:', err);
          return res.status(500).send('Chyba při mazání aktivity');
        }
        res.redirect('/planner');
      }
    );
  });

  // Soft delete - označit jako smazanou
  router.post('/planner/:id/soft-delete', (req, res) => {
    const activityId = req.params.id;

    db.run(
      `UPDATE planned_activities 
       SET status = 'deleted'
       WHERE id = ?`,
      [activityId],
      (err) => {
        if (err) {
          console.error('Chyba při soft delete aktivity:', err);
          return res.status(500).json({ error: 'Chyba při mazání aktivity' });
        }
        res.json({ success: true });
      }
    );
  });

  // Obnovit smazanou aktivitu
  router.post('/planner/:id/restore', (req, res) => {
    const activityId = req.params.id;

    db.run(
      `UPDATE planned_activities 
       SET status = 'planned'
       WHERE id = ?`,
      [activityId],
      (err) => {
        if (err) {
          console.error('Chyba při obnovení aktivity:', err);
          return res.status(500).send('Chyba při obnovení aktivity');
        }
        res.redirect('/planner');
      }
    );
  });

  // Trvalé smazání
  router.post('/planner/:id/delete-permanent', (req, res) => {
    const activityId = req.params.id;

    db.run(
      'DELETE FROM planned_activities WHERE id = ?',
      [activityId],
      (err) => {
        if (err) {
          console.error('Chyba při trvalém mazání aktivity:', err);
          return res.status(500).send('Chyba při trvalém mazání aktivity');
        }
        res.redirect('/planner');
      }
    );
  });

  // Označit jako převedenou na úkol
  router.post('/planner/:id/convert-to-task', (req, res) => {
    const activityId = req.params.id;

    db.run(
      `UPDATE planned_activities 
       SET status = 'converted_to_task'
       WHERE id = ?`,
      [activityId],
      (err) => {
        if (err) {
          console.error('Chyba při převodu na úkol:', err);
          return res.status(500).json({ error: 'Chyba při převodu na úkol' });
        }
        res.json({ success: true });
      }
    );
  });

  // Označit jako převedenou na zprávu
  router.post('/planner/:id/convert-to-message', (req, res) => {
    const activityId = req.params.id;

    db.run(
      `UPDATE planned_activities 
       SET status = 'converted_to_message'
       WHERE id = ?`,
      [activityId],
      (err) => {
        if (err) {
          console.error('Chyba při převodu na zprávu:', err);
          return res.status(500).json({ error: 'Chyba při převodu na zprávu' });
        }
        res.json({ success: true });
      }
    );
  });

  // Endpoint pro označení aktivity jako viděné
  router.post('/planner/:id/mark-viewed', (req, res) => {
    const activityId = req.params.id;
    
    db.run(
      `UPDATE planned_activities SET is_new = 0 WHERE id = ?`,
      [activityId],
      function(err) {
        if (err) {
          console.error('Chyba při označení aktivity:', err);
          return res.status(500).json({ success: false, error: err.message });
        }
        
        console.log(`✅ Aktivita ${activityId} označena jako viděná`);
        res.json({ success: true });
      }
    );
  });

  return router;
};
