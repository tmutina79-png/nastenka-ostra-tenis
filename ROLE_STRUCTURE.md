# Struktura rolí a hierarchie

## Aktuální struktura (24. prosince 2025)

### 1️⃣ Vedení (hlavní sekce)
**Ikona:** 👔  
**Popis:** Management a vedoucí pozice

**Podřízené pozice:**
- `Vedení - Kobřík`
- `Vedení - Oski`

**Pravidla:**
- Úkoly lze přiřadit buď hlavní sekci "Vedení" nebo konkrétním osobám
- Vedení vidí všechny úkoly včetně svých podřízených
- Zaměstnanci nevidí úkoly přiřazené Vedení

---

### 2️⃣ Recepce (hlavní sekce)
**Ikona:** 📞  
**Popis:** Recepční služby a zákaznická podpora

**Podřízené pozice:**
- `Recepce - Podřízená 1`
- `Recepce - Podřízená 2`

**Pravidla:**
- Úkoly lze přiřadit buď hlavní sekci "Recepce" nebo konkrétním osobám
- Hlavní Recepce vidí všechny úkoly včetně podřízených
- Podřízené vidí všechny úkoly sekce Recepce

---

### 3️⃣ Trenér (hlavní sekce)
**Ikona:** 🎓  
**Popis:** Trenérské pozice

**Podřízené pozice:** *(zatím žádné)*

---

### 4️⃣ Správa (hlavní sekce)
**Ikona:** ⚙️  
**Popis:** Technická správa a údržba

**Podřízené pozice:** *(zatím žádné)*

---

### 5️⃣ Úklid (hlavní sekce)
**Ikona:** 🧹  
**Popis:** Úklidové služby

**Podřízené pozice:** *(zatím žádné)*

---

## Jak přidávat nové role a podřízené

### Přidání nové podřízené pozice

1. Otevřít `roles-config.js`
2. Najít příslušnou hlavní sekci
3. Přidat novou pozici do pole `subordinates`:

```javascript
RECEPCE: {
  main: 'Recepce',
  subordinates: [
    'Recepce - Podřízená 1',
    'Recepce - Podřízená 2',
    'Recepce - Nová pozice'  // ← nová
  ],
  icon: '📞',
  description: 'Recepční služby a zákaznická podpora'
}
```

### Přidání nové hlavní sekce

```javascript
NOVA_SEKCE: {
  main: 'Název sekce',
  subordinates: [
    'Název sekce - Podřízený 1'
  ],
  icon: '🎯',
  description: 'Popis sekce'
}
```

---

## Formát pojmenování

### Hlavní sekce
Formát: `Název sekce` (bez pomlčky)
- Příklad: `Vedení`, `Recepce`, `Trenér`

### Podřízené pozice
Formát: `Hlavní sekce - Jméno/Pozice`
- Příklad: `Vedení - Kobřík`, `Recepce - Podřízená 1`
- **Důležité:** Vždy použít pomlčku s mezerami ` - ` pro oddělení

---

## SQL dotazy pro filtrování

### Získat všechny úkoly Vedení (včetně podřízených)
```sql
SELECT * FROM tasks 
WHERE assigned_to LIKE 'Vedení%'
```

### Získat všechny úkoly kromě Vedení (pro zaměstnance)
```sql
SELECT * FROM tasks 
WHERE (assigned_to IS NULL OR assigned_to NOT LIKE 'Vedení%')
```

### Získat úkoly konkrétní sekce včetně podřízených
```sql
SELECT * FROM tasks 
WHERE assigned_to LIKE 'Recepce%'
```

---

## Používané soubory

- **`roles-config.js`** - Centrální konfigurace rolí a hierarchie
- **`routes/tasks.js`** - Backend logika pro filtrování úkolů
- **`views/index.ejs`** - Management dashboard (vidí všechno)
- **`views/employee-board.ejs`** - Zaměstnanecký dashboard (nevidí Vedení)
- **`views/tasks-view.ejs`** - Úkoly pro management
- **`views/employee-tasks-view.ejs`** - Úkoly pro zaměstnance

---

## Další kroky

Po přidání nových sekcí:

1. ✅ Upravit `roles-config.js`
2. 🔄 Aktualizovat formulář pro přidání úkolu (aby nabízel nové role)
3. 🔄 Aktualizovat filtry v sidebaru (pokud potřeba)
4. ⚠️ **Nezapomenout:** Restartovat server po změnách v konfiguračním souboru
