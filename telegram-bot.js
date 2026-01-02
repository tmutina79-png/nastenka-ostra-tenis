const TelegramBot = require('node-telegram-bot-api');
const fs = require('fs');
const path = require('path');

// TODO: Vyměňte za váš skutečný token od BotFather
const TELEGRAM_TOKEN = process.env.TELEGRAM_TOKEN || 'VÁŠ_TOKEN_ZDE';

// Cesta ke konfiguračnímu souboru
const CONFIG_PATH = path.join(__dirname, 'telegram-config.json');

// Inicializace bota
let bot = null;
let isEnabled = false;

// Chat ID pro jednotlivé členy týmu
let userChatIds = new Map();

// Načtení konfigurace
function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
      if (config.users) {
        Object.entries(config.users).forEach(([name, chatId]) => {
          if (chatId) {
            userChatIds.set(name, chatId);
          }
        });
        console.log(`✓ Načteno ${userChatIds.size} Telegram uživatelů z konfigurace`);
      }
    }
  } catch (error) {
    console.error('⚠️  Chyba při načítání Telegram konfigurace:', error.message);
  }
}

// Uložení konfigurace
function saveConfig() {
  try {
    const config = {
      comment: "Zde uložte Chat ID jednotlivých členů týmu. Chat ID získáte tak, že člen napíše botovi /start",
      users: Object.fromEntries(userChatIds)
    };
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf8');
    console.log('✓ Telegram konfigurace uložena');
  } catch (error) {
    console.error('❌ Chyba při ukládání Telegram konfigurace:', error.message);
  }
}

function initBot() {
  // Načíst konfiguraci s Chat ID
  loadConfig();
  
  if (!TELEGRAM_TOKEN || TELEGRAM_TOKEN === 'VÁŠ_TOKEN_ZDE') {
    console.log('⚠️  Telegram bot není nakonfigurován (chybí TELEGRAM_TOKEN)');
    return;
  }

  try {
    bot = new TelegramBot(TELEGRAM_TOKEN, { polling: true });
    isEnabled = true;
    console.log('✓ Telegram bot připraven');

    // Základní příkazy
    bot.onText(/\/start/, (msg) => {
      const chatId = msg.chat.id;
      const userName = msg.from.first_name || msg.from.username || 'Neznámý';
      
      bot.sendMessage(chatId, 
        `Ahoj ${userName}! 👋\n\n` +
        `Jsem bot pro Tenisovou nástěnku Ostra.\n\n` +
        `Budu ti posílat notifikace o:\n` +
        `✅ Nových úkolech\n` +
        `⏰ Blížících se termínech\n` +
        `💬 Nových komentářích\n\n` +
        `Tvoje Chat ID je: ${chatId}\n` +
        `Pošli toto číslo administrátorovi, aby tě mohl propojit s tvým účtem.`
      );

      console.log(`📱 Nový uživatel: ${userName} (Chat ID: ${chatId})`);
    });

    bot.onText(/\/help/, (msg) => {
      const chatId = msg.chat.id;
      bot.sendMessage(chatId,
        `🎾 Tenisová nástěnka Ostra - Nápověda\n\n` +
        `Dostupné příkazy:\n` +
        `/start - Registrace pro notifikace\n` +
        `/help - Zobrazit tuto nápovědu\n` +
        `/mychatid - Zobrazit tvoje Chat ID\n\n` +
        `Bot ti automaticky posílá notifikace o úkolech a zprávách.`
      );
    });

    bot.onText(/\/mychatid/, (msg) => {
      const chatId = msg.chat.id;
      bot.sendMessage(chatId, `Tvoje Chat ID je: \`${chatId}\``, { parse_mode: 'Markdown' });
    });

    // Zachytávání chyb
    bot.on('polling_error', (error) => {
      console.error('Telegram polling error:', error.code, error.message);
    });

  } catch (error) {
    console.error('❌ Chyba při inicializaci Telegram bota:', error.message);
    isEnabled = false;
  }
}

// Registrace Chat ID pro konkrétního člena
function registerUserChatId(memberName, chatId) {
  userChatIds.set(memberName, chatId);
  saveConfig();
  console.log(`✓ Registrováno Chat ID pro ${memberName}: ${chatId}`);
}

// Odeslání notifikace konkrétnímu členovi
async function sendNotification(memberName, message, options = {}) {
  if (!isEnabled || !bot) {
    console.log('⚠️  Telegram bot není aktivní - notifikace nebyla odeslána');
    return false;
  }

  const chatId = userChatIds.get(memberName);
  
  if (!chatId) {
    console.log(`⚠️  Chat ID pro ${memberName} není registrováno`);
    return false;
  }

  try {
    await bot.sendMessage(chatId, message, {
      parse_mode: 'HTML',
      ...options
    });
    console.log(`✓ Telegram notifikace odeslána: ${memberName}`);
    return true;
  } catch (error) {
    console.error(`❌ Chyba při odesílání Telegram notifikace pro ${memberName}:`, error.message);
    return false;
  }
}

// Odeslání notifikace o novém úkolu
async function notifyNewTask(assignedTo, taskTitle, dueDate, priority) {
  const priorityEmoji = {
    'vysoká': '🔴',
    'střední': '🟡',
    'nízká': '🟢'
  };

  const message = 
    `🆕 <b>Nový úkol přiřazen!</b>\n\n` +
    `${priorityEmoji[priority] || '⚪'} <b>${taskTitle}</b>\n\n` +
    `📅 Termín: ${dueDate ? new Date(dueDate).toLocaleDateString('cs-CZ') : 'Nestanoven'}\n` +
    `⚡ Priorita: ${priority}\n\n` +
    `Zobrazit na nástěnce: http://localhost:3000`;

  return await sendNotification(assignedTo, message);
}

// Odeslání notifikace o blížícím se termínu
async function notifyUpcomingDeadline(assignedTo, taskTitle, daysLeft) {
  const message = 
    `⏰ <b>Blíží se termín!</b>\n\n` +
    `📋 ${taskTitle}\n\n` +
    `⏳ Zbývá: <b>${daysLeft} dní</b>\n\n` +
    `Zobrazit na nástěnce: http://localhost:3000`;

  return await sendNotification(assignedTo, message);
}

// Odeslání notifikace o novém komentáři
async function notifyNewComment(assignedTo, taskTitle, commentAuthor, commentText) {
  const shortComment = commentText.length > 100 
    ? commentText.substring(0, 100) + '...' 
    : commentText;

  const message = 
    `💬 <b>Nový komentář k úkolu</b>\n\n` +
    `📋 ${taskTitle}\n` +
    `👤 ${commentAuthor}:\n` +
    `"${shortComment}"\n\n` +
    `Zobrazit na nástěnce: http://localhost:3000`;

  return await sendNotification(assignedTo, message);
}

// Odeslání notifikace o dokončení úkolu
async function notifyTaskCompleted(assignedTo, taskTitle, completedBy) {
  const message = 
    `✅ <b>Úkol dokončen!</b>\n\n` +
    `📋 ${taskTitle}\n` +
    `👤 Dokončil: ${completedBy}\n\n` +
    `Zobrazit na nástěnce: http://localhost:3000`;

  return await sendNotification(assignedTo, message);
}

module.exports = {
  initBot,
  registerUserChatId,
  sendNotification,
  notifyNewTask,
  notifyUpcomingDeadline,
  notifyNewComment,
  notifyTaskCompleted,
  isEnabled: () => isEnabled
};
