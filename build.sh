#!/bin/bash
# Render build script - inicializace databáze

echo "🔧 Inicializace databáze pro Render..."

# Vytvoření db složky, pokud neexistuje
mkdir -p db

# Kontrola, zda již databáze existuje
if [ ! -f "db/database.sqlite" ]; then
  echo "📦 Vytváření nové databáze..."
  # Databáze se vytvoří automaticky při prvním spuštění app.js
  # Zde můžeme přidat seed data, pokud je potřeba
else
  echo "✅ Databáze již existuje"
fi

echo "✅ Build dokončen"
