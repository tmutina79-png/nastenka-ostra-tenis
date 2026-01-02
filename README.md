# 🎾 SC Ostra tenis

Webová aplikace pro správu úkolů a organizaci sportovního centra s čistou architekturou.

## 🚀 Funkce

- ✅ Přidávání úkolů s názvem, popisem, termínem a přiřazením
- ✅ **Editace úkolů** - úprava existujících úkolů
- ✅ **Mazání úkolů** - s potvrzením před smazáním
- ✅ **Filtrace podle rolí** - Trenér, Recepce, Správa, Úklid
- ✅ Vizuální rozlišení úkolů podle rolí
- ✅ Zvýraznění úkolů po termínu (červeně) a úkolů s termínem dnes (oranžově)
- ✅ Označování úkolů jako hotových
- ✅ Responzivní design pro mobily a tablety
- ✅ SQLite databáze pro trvalé uložení dat
- ✅ Čistá architektura s oddělenými routes a views

## 📦 Instalace

1. Nainstalujte závislosti:
```bash
npm install
```

2. Spusťte aplikaci:
```bash
npm start
```

Nebo pro vývoj s automatickým restartem:
```bash
npm run dev
```

3. Otevřete prohlížeč na adrese: `http://localhost:3000`

## 🛠️ Technologie

- **Node.js** + **Express** - Backend framework
- **EJS** - Template engine s layouts
- **SQLite3** - Databáze
- **CSS3** - Styling s moderními efekty

## 📂 Struktura projektu

```
tenis-nastenka/
│
├── app.js                  # Hlavní soubor aplikace
├── package.json            # NPM závislosti
├── db/
│   └── database.sqlite     # SQLite databáze (vytvoří se automaticky)
├── routes/
│   └── tasks.js            # Route handlers pro úkoly
├── views/
│   ├── layout.ejs          # Hlavní layout template
│   ├── index.ejs           # Přehled úkolů
│   └── task.ejs            # Editace úkolu
├── public/
│   └── style.css           # Styly
└── README.md
```

## 🎯 Použití

### Navigace

- **Všechny úkoly** - zobrazí všechny úkoly
- **Filtry (Trenér/Recepce/Správa/Úklid)** - zobrazí pouze úkoly pro danou roli

### Operace s úkoly

- **Přidat úkol** - vyplňte formulář nahoře na stránce
- **Označit jako hotovo** - klikněte na tlačítko "✓ Hotovo"
- **Upravit úkol** - klikněte na tlačítko "✎ Upravit"
- **Smazat úkol** - klikněte na tlačítko "🗑" (vyžaduje potvrzení)

### Barevné označení

- 🔴 **Červená karta** - úkol po termínu
- 🟠 **Oranžová karta** - úkol s termínem dnes
- 🟢 **Zelená karta** - dokončený úkol

## 🔮 Možná rozšíření

- [ ] Přihlašování podle rolí (autentizace)
- [ ] Dashboard se statistikami
- [ ] Export úkolů do PDF/Excel
- [ ] Email notifikace pro úkoly blížící se termínu
- [ ] Přiřazení více osob k jednomu úkolu
- [ ] Komentáře a historie změn úkolu
- [ ] Kalendářní zobrazení úkolů

## 📝 Technické detaily

### API Endpointy

- `GET /` - Přehled všech úkolů
- `GET /filter/:role` - Filtrované úkoly podle role
- `POST /add` - Přidání nového úkolu
- `GET /edit/:id` - Zobrazení formuláře pro editaci
- `POST /edit/:id` - Uložení upravených úkolů
- `POST /done/:id` - Označení úkolu jako hotového
- `POST /delete/:id` - Smazání úkolu

### Databázové schéma

```sql
CREATE TABLE tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT,
  assigned_to TEXT,
  due_date TEXT,
  status TEXT DEFAULT 'open',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
)
```

## 📝 Licence

Vytvořeno pro SC Ostra tenis © 2025
