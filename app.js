// app.js – refaktorovaná verze tenisové nástěnky

const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const session = require('express-session');
const telegramBot = require('./telegram-bot');

const app = express();
const PORT = process.env.PORT || 3000;

// ===== Middleware =====
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use(express.json());

// Session middleware pro autentizaci
app.use(session({
  secret: 'tenis-ostra-secret-2025',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 } // 24 hodin
}));

// ===== View engine =====
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// ===== Databáze =====
const db = new sqlite3.Database('./db/database.sqlite', (err) => {
  if (err) {
    console.error('Chyba při připojení k databázi:', err);
  } else {
    console.log('✓ Databáze připojena');
  }
});

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      assigned_to TEXT,
      due_date TEXT,
      status TEXT DEFAULT 'open',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      created_by TEXT,
      last_edited_at TEXT,
      last_edited_by TEXT
    )
  `, (err) => {
    if (err) {
      console.error('Chyba při vytváření tabulky:', err);
    } else {
      console.log('✓ Tabulka tasks je připravena');
    }
  });

  // Přidat nové sloupce do existující tabulky, pokud neexistují
  db.run(`ALTER TABLE tasks ADD COLUMN created_by TEXT`, (err) => {
    if (err && !err.message.includes('duplicate column')) {
      console.error('Chyba při přidávání sloupce created_by:', err);
    }
  });

  db.run(`ALTER TABLE tasks ADD COLUMN last_edited_at TEXT`, (err) => {
    if (err && !err.message.includes('duplicate column')) {
      console.error('Chyba při přidávání sloupce last_edited_at:', err);
    }
  });

  db.run(`ALTER TABLE tasks ADD COLUMN last_edited_by TEXT`, (err) => {
    if (err && !err.message.includes('duplicate column')) {
      console.error('Chyba při přidávání sloupce last_edited_by:', err);
    }
  });

  db.run(`ALTER TABLE tasks ADD COLUMN image_path TEXT`, (err) => {
    if (err && !err.message.includes('duplicate column')) {
      console.error('Chyba při přidávání sloupce image_path:', err);
    }
  });

  // Přidat sloupec priority do existující tabulky, pokud neexistuje
  db.run(`ALTER TABLE tasks ADD COLUMN priority TEXT DEFAULT 'normal'`, (err) => {
    if (err && !err.message.includes('duplicate column')) {
      console.error('Chyba při přidávání sloupce priority:', err);
    }
  });

  // Tabulka pro historii úprav úkolů
  db.run(`
    CREATE TABLE IF NOT EXISTS task_edits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL,
      edited_by TEXT NOT NULL,
      edited_at TEXT DEFAULT CURRENT_TIMESTAMP,
      old_title TEXT,
      new_title TEXT,
      old_description TEXT,
      new_description TEXT,
      old_assigned_to TEXT,
      new_assigned_to TEXT,
      old_due_date TEXT,
      new_due_date TEXT,
      FOREIGN KEY (task_id) REFERENCES tasks(id)
    )
  `, (err) => {
    if (err) {
      console.error('Chyba při vytváření tabulky task_edits:', err);
    } else {
      console.log('✓ Tabulka task_edits je připravena');
    }
  });

  // Tabulka pro komentáře/odpovědi k úkolům
  db.run(`
    CREATE TABLE IF NOT EXISTS task_responses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL,
      response_text TEXT NOT NULL,
      author TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      is_read INTEGER DEFAULT 0,
      FOREIGN KEY (task_id) REFERENCES tasks(id)
    )
  `, (err) => {
    if (err) {
      console.error('Chyba při vytváření tabulky task_responses:', err);
    } else {
      console.log('✓ Tabulka task_responses je připravena');
    }
  });

  // Přidat sloupec is_read do existující tabulky, pokud neexistuje
  db.run(`ALTER TABLE task_responses ADD COLUMN is_read INTEGER DEFAULT 0`, (err) => {
    if (err && !err.message.includes('duplicate column')) {
      console.error('Chyba při přidávání sloupce is_read:', err);
    }
  });

  // Přidat sloupec addressed_to do existující tabulky, pokud neexistuje
  db.run(`ALTER TABLE task_responses ADD COLUMN addressed_to TEXT`, (err) => {
    if (err && !err.message.includes('duplicate column')) {
      console.error('Chyba při přidávání sloupce addressed_to:', err);
    }
  });

  // Přidat sloupec confirmed_by do existující tabulky, pokud neexistuje
  db.run(`ALTER TABLE task_responses ADD COLUMN confirmed_by TEXT`, (err) => {
    if (err && !err.message.includes('duplicate column')) {
      console.error('Chyba při přidávání sloupce confirmed_by:', err);
    }
  });

  // Přidat sloupec confirmed_at do existující tabulky, pokud neexistuje
  db.run(`ALTER TABLE task_responses ADD COLUMN confirmed_at TEXT`, (err) => {
    if (err && !err.message.includes('duplicate column')) {
      console.error('Chyba při přidávání sloupce is_read:', err);
    }
  });

  // Přidat sloupec is_read do task_responses, pokud neexistuje
  db.run(`ALTER TABLE task_responses ADD COLUMN is_read INTEGER DEFAULT 0`, (err) => {
    if (err && !err.message.includes('duplicate column')) {
      console.error('Chyba při přidávání sloupce is_read:', err);
    }
  });

  db.run(`
    CREATE TABLE IF NOT EXISTS planned_activities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      planned_date TEXT NOT NULL,
      assigned_to TEXT,
      status TEXT DEFAULT 'planned',
      completed_at TEXT,
      completed_by TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `, (err) => {
    if (err) {
      console.error('Chyba při vytváření tabulky planned_activities:', err);
    } else {
      console.log('✓ Tabulka planned_activities je připravena');
    }
  });

  // Tabulka pro sledování "viděných" úkolů (pro notifikace nových úkolů)
  db.run(`
    CREATE TABLE IF NOT EXISTS task_views (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL,
      viewer_role TEXT NOT NULL,
      viewed_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
      UNIQUE(task_id, viewer_role)
    )
  `, (err) => {
    if (err) {
      console.error('Chyba při vytváření tabulky task_views:', err);
    } else {
      console.log('✓ Tabulka task_views je připravena');
    }
  });

  // ===== TABULKY PRO ZPRÁVY =====
  
  // Opravit staré úkoly se statusem 'pending' na 'open'
  db.run(`UPDATE tasks SET status = 'open' WHERE status = 'pending'`, (err) => {
    if (err) {
      console.error('Chyba při opravě statusů úkolů:', err);
    }
  });
});

// ===== Routes =====
const taskRoutes = require('./routes/tasks');
const plannerRoutes = require('./routes/planner');
const messagesRoutes = require('./routes/messages');
app.use('/', taskRoutes(db));
app.use('/', plannerRoutes(db));
app.use('/messages', messagesRoutes(db));

// ===== Error handling =====
app.use((req, res) => {
  res.status(404).render('index', { 
    tasks: [],
    activities: [],
    error: 'Stránka nenalezena' 
  });
});

// ===== Server =====
app.listen(PORT, () => {
  console.log(`🎾 Nástěnka běží na http://localhost:${PORT}`);
  
  // Inicializace Telegram bota
  telegramBot.initBot();
});

// Graceful shutdown
process.on('SIGINT', () => {
  db.close((err) => {
    if (err) {
      console.error('Chyba při zavírání databáze:', err);
    } else {
      console.log('\n✓ Databáze uzavřena');
    }
    process.exit(0);
  });
});
