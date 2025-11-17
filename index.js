const { TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");
const input = require("input"); // npm i input
const config = require("./config");

const {
  apiId,
  apiHash,
  stringSession,
  BASE_CHANNEL,
  MAIN_GROUP,
  CONNECT_TO_SOURCES_ON_START = false,
  MEDIA_GROUP_DEBOUNCE_MS = 1500,
} = config;
const stringSessionInstance = new StringSession(stringSession || "");

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

const categories = {
  "Мужская одежда": 1171,
  "Детская одежда": 4,
  Неликвиды: 1176,
  "Сумки Рюкзаки": 1178,
  Обувь: 1173,
  "Носки колготки чулки": 1180,
  Ткани: 2278,
  "Верхняя одежда": 2280,
  "Большие размеры": 1182,
  "Головные уборы": 1169,
  "Женская одежда": 2,
  "Домашняя одежда": 2281,
  "Нарядная одежда": 2276,
  "Нижнее белье": 2288,
};

const sourceList = {
  "Мужская одежда": config.SOURCE_LIST_MAN,
  "Детская одежда": config.SOURCE_LIST_KIDS,
  Неликвиды: config.SOURCE_LIST_NELEKVIDY,
  "Сумки Рюкзаки": config.SOURCE_LIST_BAGS,
  Обувь: config.SOURCE_LIST_SHOES,
  "Носки колготки чулки": config.SOURCE_LIST_SOCKS,
  Ткани: config.SOURCE_LIST_FABRICS,
  "Верхняя одежда": config.SOURCE_LIST_OUTERWEAR,
  "Большие размеры": config.SOURCE_LIST_PLUS_SIZES,
  "Головные уборы": config.SOURCE_LIST_HEADWEAR,
  "Женская одежда": config.SOURCE_LIST_WOMEN,
  "Домашняя одежда": config.SOURCE_LIST_HOMEWEAR,
  "Нарядная одежда": config.SOURCE_LIST_DRESSY_CLOTHING,
  "Нижнее белье": config.SOURCE_LIST_UNDERWEAR,
};

const usernameToCategoryMap = buildUsernameCategoryMap(sourceList);
const mediaGroupBuffers = new Map();
const baseChannelDiscussionId = getInternalId(BASE_CHANNEL);
const baseChannelDiscussionLinkPrefix = `https://t.me/c/${baseChannelDiscussionId}`;

(async () => {
  console.log("Запуск Telegram-клиента...");
  const client = new TelegramClient(stringSessionInstance, apiId, apiHash, {
    connectionRetries: 5,
  });

  await client.start({
    phoneNumber: async () => await input.text("Введите номер телефона:"),
    password: async () => await input.text("Введите пароль (если есть):"),
    phoneCode: async () => await input.text("Введите код из Telegram:"),
    onError: err => console.log("Ошибка:", err),
  });

  console.log("Клиент подключен.");
  console.log("Сессия сохранена:", client.session.save());

  client.addEventHandler(async event => {
    try {
      const message = event.message;
      if (!message) {
        return;
      }

      if (message.groupedId) {
        handleGroupedMessage(client, message);
        return;
      }

      await processMediaBatch(client, [message]);
    } catch (error) {
      console.error("Ошибка при обработке нового сообщения:", error);
    }
  });

  console.log("Подписываемся на новые сообщения...");
  if (CONNECT_TO_SOURCES_ON_START) {
    for (const [category, sources] of Object.entries(sourceList)) {
      for (const source of sources) {
        try {
          const entity = await client.getEntity(source);
          console.log(`Подключаемся к: ${source} (${category}, ${entity.id})`);
          await sleep(900);
        } catch (error) {
          console.error(
            `Ошибка при подключении к источнику ${source}:`,
            error
          );
        }
      }
    }
  } else {
    console.log(
      "Пропускаем ручное подключение к источникам (CONNECT_TO_SOURCES_ON_START = false)."
    );
  }

  console.log("Скрипт запущен и отслеживает новые сообщения!");
})();

function buildUsernameCategoryMap(list) {
  const map = new Map();
  for (const [category, sources] of Object.entries(list)) {
    sources.forEach(source => {
      const normalized = normalizeSource(source);
      if (normalized && !map.has(normalized)) {
        map.set(normalized, category);
      }
    });
  }
  return map;
}

function normalizeSource(source = "") {
  return source
    .replace("https://t.me/", "")
    .replace("@", "")
    .replace(/\//g, "")
    .toLowerCase();
}

function getInternalId(id) {
  const stringId = String(id);
  if (stringId.startsWith("-100")) {
    return stringId.slice(4);
  }
  return stringId.replace("-", "");
}

function extractMediaFromMessage(message) {
  if (!message) {
    return null;
  }

  if (message.forward_from) {
    const originalMessage = message.forward_from;
    if (
      originalMessage &&
      originalMessage.media &&
      originalMessage.media.photo
    ) {
      return originalMessage.media;
    }
  }

  if (message.media && message.media.photo) {
    return message.media;
  }

  return null;
}

async function resolveChat(client, message) {
  if (message.chat) {
    return message.chat;
  }

  if (message.peerId) {
    try {
      return await client.getEntity(message.peerId);
    } catch (err) {
      return null;
    }
  }

  return null;
}

function getCategoryForChat(chat) {
  if (!chat || !chat.username) {
    return null;
  }

  const normalized = normalizeSource(chat.username);
  return usernameToCategoryMap.get(normalized) || null;
}

function buildPostLink(chat, messageId) {
  if (!chat) {
    return "";
  }

  if (chat.username) {
    return `https://t.me/${chat.username}/${messageId}`;
  }

  return `https://t.me/c/${getInternalId(chat.id)}/${messageId}`;
}

function buildSourceLink(chat) {
  if (!chat) {
    return "";
  }

  return chat.username
    ? `https://t.me/${chat.username}`
    : `https://t.me/c/${getInternalId(chat.id)}`;
}

function normalizeFilesArray(files) {
  if (!files.length) {
    return null;
  }

  return files.length === 1 ? files[0] : files;
}

async function processMediaBatch(client, messages) {
  if (!messages.length) {
    return;
  }

  const uniqueMessages = Array.from(
    new Map(messages.map(msg => [msg.id, msg])).values()
  ).sort((a, b) => a.id - b.id);

  const chat = await resolveChat(client, uniqueMessages[0]);
  if (!chat) {
    return;
  }

  const category = getCategoryForChat(chat);
  if (!category) {
    return;
  }

  const replyToId = categories[category];
  if (!replyToId) {
    return;
  }

  const mediaFiles = uniqueMessages
    .map(msg => extractMediaFromMessage(msg))
    .filter(media => media && media.photo)
    .map(media => media.photo);

  if (!mediaFiles.length) {
    return;
  }

  const filesPayload = normalizeFilesArray(mediaFiles);
  const postLink = buildPostLink(chat, uniqueMessages[0].id);
  const sourceGroupLink = buildSourceLink(chat);

  const baseMsg = await client.sendMessage(BASE_CHANNEL, {
    message:
      `*[Перейти к посту](${postLink})*\n\n` +
      `*[Войти в группу](${sourceGroupLink})*`,
    file: filesPayload,
    parseMode: "md2",
  });

  const baseMsgId = Array.isArray(baseMsg) ? baseMsg[0].id : baseMsg.id;
  const contactLink = `${baseChannelDiscussionLinkPrefix}/${baseMsgId}`;

  const mainGroupMsg = await client.sendMessage(MAIN_GROUP, {
    message: `*[Узнать контакт](${contactLink})*`,
    file: filesPayload,
    parseMode: "md2",
    replyTo: replyToId,
  });

  const mainGroupMsgId = Array.isArray(mainGroupMsg)
    ? mainGroupMsg[0].id
    : mainGroupMsg.id;

  console.log(`Отправлено сообщение в MAIN_GROUP с ID: ${mainGroupMsgId}`);
  console.log(`Сообщение отправлено в BASE_CHANNEL: ${baseMsgId}`);

  await sleep(1000);
}

function getPeerKey(message) {
  if (message.chat && message.chat.id) {
    return message.chat.id.toString();
  }

  const peerId = message.peerId;
  if (!peerId) {
    return null;
  }

  if ("channelId" in peerId) {
    return `channel_${peerId.channelId.toString()}`;
  }

  if ("chatId" in peerId) {
    return `chat_${peerId.chatId.toString()}`;
  }

  if ("userId" in peerId) {
    return `user_${peerId.userId.toString()}`;
  }

  return null;
}

function handleGroupedMessage(client, message) {
  const peerKey = getPeerKey(message);
  if (!peerKey || !message.groupedId) {
    processMediaBatch(client, [message]);
    return;
  }

  const bufferKey = `${peerKey}_${message.groupedId.toString()}`;
  let buffer = mediaGroupBuffers.get(bufferKey);

  if (!buffer) {
    buffer = { messages: [] };
    mediaGroupBuffers.set(bufferKey, buffer);
  }

  buffer.messages.push(message);

  if (buffer.timer) {
    clearTimeout(buffer.timer);
  }

  buffer.timer = setTimeout(() => {
    mediaGroupBuffers.delete(bufferKey);
    processMediaBatch(client, buffer.messages).catch(error => {
      console.error("Ошибка при обработке группы медиа:", error);
    });
  }, MEDIA_GROUP_DEBOUNCE_MS);
}
