## 🚀 NÁVOD: Nasazení na Render.com

### Krok 1: Příprava GitHub repozitáře

1. **Vytvoř Git repozitář** (pokud ještě nemáš):
```bash
cd "/Users/tomasmutina/Documents/Nástěnka Ostra tenis"
git init
git add .
git commit -m "Initial commit - Nástěnka Ostra Tenis"
```

2. **Vytvoř GitHub repozitář**:
   - Jdi na https://github.com/new
   - Název: `nastenka-ostra-tenis`
   - Nastavení: Private (nebo Public)
   - Klikni "Create repository"

3. **Nahraj kód na GitHub**:
```bash
git remote add origin https://github.com/TVOJE_JMENO/nastenka-ostra-tenis.git
git branch -M main
git push -u origin main
```

---

### Krok 2: Nasazení na Render.com

1. **Registrace na Render**:
   - Jdi na https://render.com
   - Klikni "Get Started for Free"
   - Přihlaš se pomocí GitHub účtu

2. **Vytvoření nové služby**:
   - Klikni "New +"
   - Vyber "Web Service"
   - Připoj GitHub repozitář `nastenka-ostra-tenis`

3. **Konfigurace**:
   - **Name**: `nastenka-ostra-tenis`
   - **Environment**: `Node`
   - **Build Command**: `npm install && chmod +x build.sh && ./build.sh`
   - **Start Command**: `npm start`
   - **Plan**: Free

4. **Environment Variables** (volitelné):
   - `NODE_ENV` = `production`
   - `PORT` = `3000`

5. **Deploy**:
   - Klikni "Create Web Service"
   - Render automaticky buildne a deployuje aplikaci
   - První build trvá 2-5 minut

---

### Krok 3: Přístup k aplikaci

Po dokončení deploye dostaneš URL typu:
```
https://nastenka-ostra-tenis.onrender.com
```

**Poznámka**: Free plan na Renderu:
- ✅ Zdarma
- ✅ Automatické HTTPS
- ✅ Automatické redeploye při push do GitHub
- ⚠️ Po 15 min neaktivity se server uspí (první načtení pak trvá 30-60s)

---

### Krok 4: Vlastní doména (volitelné)

Pokud chceš použít vlastní doménu:

1. V Render dashboard:
   - Klikni na svou službu
   - Settings → Custom Domain
   - Přidej svou doménu (např. `nastenka.ostratennis.cz`)

2. U svého domain registrátora:
   - Přidej CNAME záznam:
     ```
     nastenka  →  nastenka-ostra-tenis.onrender.com
     ```

---

### 🔧 Aktualizace aplikace

Při každé změně kódu:
```bash
git add .
git commit -m "Popis změny"
git push
```

Render automaticky detekuje změnu a re-deployuje aplikaci.

---

### 📊 Monitorování

- **Dashboard**: https://dashboard.render.com
- **Logy**: Klikni na službu → "Logs"
- **Restart**: Services → Restart

---

### ⚠️ Důležité poznámky

1. **Databáze**: SQLite databáze se vytvoří nová při každém restartu. Pro persistent data doporuču upgrade na PostgreSQL (Render má free tier).

2. **Uploads**: Soubory nahrané do `public/uploads/` se ztratí při restartu. Pro persistent storage použij cloud storage (S3, Cloudinary).

3. **Telegram Bot**: Pokud používáš Telegram, nastav environment variable `TELEGRAM_TOKEN`.

---

### 🆘 Řešení problémů

**Build selhává?**
- Zkontroluj logy v Render dashboard
- Ověř, že `package.json` má všechny dependencies

**Aplikace nejde načíst?**
- Free plan se uspí po 15 min → první načtení trvá déle
- Zkontroluj, že PORT je nastaven správně (3000)

**Databáze je prázdná?**
- SQLite není persistent na free planu
- Upgrade na paid plan nebo přejdi na PostgreSQL

---

## ✅ Soubory připravené pro deploy

- ✅ `render.yaml` - Konfigurace Render služby
- ✅ `build.sh` - Build script pro inicializaci
- ✅ `package.json` - Dependencies
- ✅ `.gitignore` - Git ignore pravidla
- ✅ `README.md` - Dokumentace

**Můžeš začít s Krokem 1! 🚀**
