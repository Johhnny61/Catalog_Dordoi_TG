const { TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");
const input = require("input"); // npm i input
const config = require("./config");

const { apiId, apiHash, stringSession, BASE_CHANNEL, MAIN_GROUP } = config;
const stringSessionInstance = new StringSession(stringSession || "");

// Функция для паузы
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Категории и их ветки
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

// Источники для каждой категории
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

  // Обработка нового сообщения
  client.addEventHandler(async event => {
    try {
      const message = event.message;

      // Проверяем, есть ли медиа или пересланное сообщение
      if (!message || (!message.media && !message.forward_from)) {
        return;
      }

      let media = message.media;

      // Если сообщение переслано, получаем оригинальное сообщение
      if (message.forward_from) {
        const originalMessage = message.forward_from;
        if (
          originalMessage &&
          originalMessage.media &&
          originalMessage.media.photo
        ) {
          media = originalMessage.media; // используем фото из пересланного сообщения
        } else {
          return; // Если в пересланном сообщении нет фото, пропускаем
        }
      }

      if (!media || !media.photo) {
        return; // Если нет фото, пропускаем
      }

      let chat;
      if (message.chat) {
        chat = message.chat;
      } else if (message.peerId) {
        try {
          chat = await client.getEntity(message.peerId);
        } catch (err) {
          return;
        }
      }

      if (!chat) {
        return;
      }

      const postLink = `https://t.me/c/${chat.id}/${message.id}`;
      const sourceGroupLink = chat.username
        ? `https://t.me/${chat.username}`
        : `https://t.me/c/${chat.id}`;

      // Преобразуем chat.id в число
      const chatIdNum = Number(chat.id);

      // Нормализуем ссылки в sourceList, убираем https://t.me/
      const normalizedSourceList = Object.fromEntries(
        Object.entries(sourceList).map(([category, sources]) => [
          category,
          sources.map(source => source.replace("https://t.me/", "")),
        ])
      );

      // Определяем категорию по источнику
      let category = null;
      for (const [cat, sources] of Object.entries(normalizedSourceList)) {
        if (sources.includes(chat.username)) {
          category = cat;
          break;
        }
      }

      if (!category) {
        return;
      }

      const replyToId = categories[category];
      if (!replyToId) {
        return;
      }

      // Отправляем фото в BASE_CHANNEL
      const baseMsg = await client.sendMessage(BASE_CHANNEL, {
        message:
          `*[Перейти к посту](${postLink})*\n\n` +
          `*[Войти в группу](${sourceGroupLink})*`,
        file: media.photo, // Используем медиа фото из пересланного сообщения
        parseMode: "md2",
      });

      // Отправляем сообщение в MAIN_GROUP с учетом ветки
      await client.sendMessage(MAIN_GROUP, {
        message: `*[Узнать контакт](https://t.me/c/2315152255/${baseMsg.id})*`,
        file: media.photo, // Используем медиа фото из пересланного сообщения
        parseMode: "md2",
        replyTo: replyToId,
      });

      console.log(`Получено сообщение с фото: ${message.id}`);
      console.log(`Категория найдена: ${category}`);
      console.log(`Сообщение отправлено в BASE_CHANNEL: ${baseMsg.id}`);

      await sleep(1000);
    } catch (error) {
      console.error("Ошибка при обработке нового сообщения:", error);
    }
  });

  console.log("Подписываемся на новые сообщения...");
  for (const [category, sources] of Object.entries(sourceList)) {
    for (const source of sources) {
      try {
        const entity = await client.getEntity(source);
        console.log(`Подключаемся к: ${source} (${category}, ${entity.id})`);
        await sleep(900);
      } catch (error) {
        console.error(`Ошибка при подключении к источнику ${source}:`, error);
      }
    }
  }

  console.log("Скрипт запущен и отслеживает новые сообщения!");
})();
