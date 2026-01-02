# 🤖 Telegram Bot - Návod k nastavení

## 📱 Krok 1: Vytvoření bota v Telegramu

1. Otevřete Telegram na telefonu
2. Vyhledejte: **@BotFather**
3. Napište: `/newbot`
4. Zadejte název bota (např.: **Tenis Ostra Nástěnka**)
5. Zadejte username (musí končit na "bot", např.: **ostra_tenis_bot**)
6. BotFather vám pošle **API token** (např.: `1234567890:ABCdefGHIjklMNOpqrsTUVwxyz`)

**⚠️ DŮLEŽITÉ: Token si uložte - budete ho potřebovat!**

---

## 🔧 Krok 2: Nastavení tokenu v aplikaci

Máte dvě možnosti:

### Varianta A: Přes proměnnou prostředí (doporučeno)
```bash
export TELEGRAM_TOKEN="váš_token_zde"
node app.js
```

### Varianta B: Přímo v souboru telegram-bot.js
Otevřete soubor `telegram-bot.js` a na řádku 6 vyměňte:
```javascript
const TELEGRAM_TOKEN = process.env.TELEGRAM_TOKEN || 'VÁŠ_TOKEN_ZDE';
```
na:
```javascript
const TELEGRAM_TOKEN = process.env.TELEGRAM_TOKEN || '1234567890:ABCdefGHIjklMNOpqrsTUVwxyz';
```

---

## 👥 Krok 3: Registrace členů týmu

Každý člen týmu musí:

1. **Najít vašeho bota v Telegramu**
   - Vyhledat username bota (např.: `@ostra_tenis_bot`)

2. **Spustit konverzaci**
   - Kliknout na "START" nebo napsat `/start`
   - Bot odpoví a zobrazí **Chat ID** (např.: `123456789`)

3. **Zaslat Chat ID administrátorovi**
   - Člen pošle své Chat ID vám
   - Nebo si ho sám přečte a řekne vám

---

## ⚙️ Krok 4: Přidání Chat ID do konfigurace

Otevřete soubor `telegram-config.json` a doplňte Chat ID:

```json
{
  "users": {
    "Oski": 123456789,
    "Kobřík": 987654321,
    "Petra": 555666777,
    "Renata": null,
    "Zuzka": null
  }
}
```

**Nebo** použijte příkaz v konzoli Node.js:
```javascript
const telegramBot = require('./telegram-bot');
telegramBot.registerUserChatId('Oski', 123456789);
```

---

## ✅ Krok 5: Testování

1. Restartujte server:
   ```bash
   node app.js
   ```

2. V konzoli by mělo být:
   ```
   ✓ Telegram bot připraven
   ✓ Načteno X Telegram uživatelů z konfigurace
   ```

3. Vytvořte testovací úkol pro někoho z týmu

4. Člen by měl dostat Telegram notifikaci! 🎉

---

## 📬 Jaké notifikace bot posílá?

Bot automaticky posílá zprávy když:

- 🆕 **Nový úkol** - je přiřazen členu týmu
- ⏰ **Blíží se termín** - úkol má termín do 3 dnů
- 💬 **Nový komentář** - někdo komentuje úkol člena
- ✅ **Úkol dokončen** - úkol člena je označen jako hotový

---

## 🛠 Příkazy bota

Členové mohou botovi napsat:

- `/start` - Registrace a zobrazení Chat ID
- `/help` - Nápověda
- `/mychatid` - Zobrazit svoje Chat ID

---

## ❓ Časté problémy

### Bot neodpovídá
- Zkontrolujte, že token je správný
- Zkontrolujte, že server běží
- Zkontrolujte konzoli pro chybové hlášky

### Notifikace nepřicházejí
- Zkontrolujte, že Chat ID je správně v `telegram-config.json`
- Zkontrolujte, že jméno v úkolu odpovídá jménu v konfiguraci
- Zkontrolujte konzoli - měla by být zpráva "✓ Telegram notifikace odeslána"

### "Chat not found"
- Člen musí nejprve napsat botovi `/start`
- Teprve pak může dostávat zprávy

---

## 🔒 Bezpečnost

- **NIKDY** nesdílejte váš Bot Token veřejně
- Token je jako heslo - kdo ho má, může ovládat bota
- Pokud token unikne, vytvořte nového bota přes @BotFather

---

## 💡 Tipy

1. **Skupinový chat**: Můžete vytvořit Telegram skupinu pro celý tým
2. **Vlastní notifikace**: Upravit zprávy v souboru `telegram-bot.js`
3. **Časování**: Přidat automatické denní souhrny
4. **Priorita**: Různé emoji pro různé priority úkolů

---

**Máte otázky? Napište mi!** 🎾
