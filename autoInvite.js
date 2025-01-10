const { TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");
const input = require("input"); // npm i input
const config = require("./config"); // Импортируем переменные из config.js
const { Api } = require("telegram");
const list = [
  "https://t.me/diannnaamir",
  "https://t.me/Kumush_brand_dordoi",
  "https://t.me/modanew_optom",
  "https://t.me/dordoidjinsa",
  "https://t.me/aitmyrzaevaa",
  "https://t.me/design_by_korea",
  "https://t.me/diana_style_s",
  "https://t.me/mirbek_dordoi",
  "https://t.me/sagu_collection",
  "https://t.me/kurtkidordoi",
  "https://t.me/miss_lemonnnn",
  "https://t.me/koshelki143",
  "https://t.me/gulnazSumka",
  "https://t.me/mir_chasov_bishkek312",
  "https://t.me/luxury_bags_erkinai",
  "https://t.me/Andrei0456",
  "https://t.me/yXtODeRHFu04OWRi",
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
        console.log("Added: ", list[i]);

        // Задержка 900 мс
        await sleep(5000);
      } catch (error) {
        console.log("not added: ", error);
      }
    }
  }
  await run();
  // Завершаем работу
  console.log("Работа завершена.");
  process.exit();
})();
