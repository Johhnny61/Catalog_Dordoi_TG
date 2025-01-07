const { TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");
const input = require("input"); // npm i input
const config = require("./config"); // Импортируем переменные из config.js
const { Api } = require("telegram");

// Создаём список всех ссылок, объединяя их из config
const list = [
  ...config.SOURCE_LIST_MAN,
  ...config.SOURCE_LIST_KIDS,
  ...config.SOURCE_LIST_NELEKVIDY,
  ...config.SOURCE_LIST_BAGS,
  ...config.SOURCE_LIST_SHOES,
  ...config.SOURCE_LIST_SOCKS,
  ...config.SOURCE_LIST_FABRICS,
  ...config.SOURCE_LIST_OUTERWEAR,
  ...config.SOURCE_LIST_PLUS_SIZES,
  ...config.SOURCE_LIST_HEADWEAR,
  ...config.SOURCE_LIST_WOMEN,
  ...config.SOURCE_LIST_HOMEWEAR,
  ...config.SOURCE_LIST_DRESSY_CLOTHING,
  ...config.SOURCE_LIST_UNDERWEAR,
];

const { apiId, apiHash, stringSession } = config; // Получаем данные из config
const stringSessionInstance = new StringSession(stringSession || ""); // Сессия Telegram

// Функция для задержки
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

(async () => {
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

  // Пример работы с Telegram API:
  async function run() {
    await client.connect(); // This assumes you have already authenticated with .start()
    for (let i = 0; i < list.length; i++) {
      try {
        const result = await client.invoke(
          new Api.channels.JoinChannel({
            channel: list[i],
          })
        );
        console.log("Добавлен: ", list[i]);

        // Задержка 5000 мс (5 секунд)
        await sleep(5000);
      } catch (error) {
        console.log("Не удалось добавить: ", error);
      }
    }
  }

  await run();
  // Завершаем работу
  console.log("Работа завершена.");
  process.exit();
})();
