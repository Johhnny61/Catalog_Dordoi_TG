const { TelegramClient } = require("telegram");
const { StringSession } = require("telegram/sessions");
const input = require("input"); // npm i input
const config = require("./config");

const { apiId, apiHash, stringSession, BASE_CHANNEL, MAIN_GROUP } = config;
const stringSessionInstance = new StringSession(stringSession || "");

// Функция для задержки
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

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

  async function deleteMessagesFromChannel(channel) {
    try {
      const entity = await client.getEntity(channel);
      console.log(`Получена сущность канала: ${channel}`);

      let offsetId = 0;

      while (true) {
        const messages = await client.getMessages(entity, {
          limit: 100,
          offsetId,
        });

        if (messages.length === 0) {
          console.log(`Все сообщения из канала ${channel} удалены.`);
          break;
        }

        const messageIds = messages
          .filter(msg => msg.out) // Удаляем только исходящие сообщения (от вашего аккаунта)
          .map(msg => msg.id);

        if (messageIds.length > 0) {
          // Удаление сообщений
          await client.deleteMessages(entity, messageIds, { revoke: true });
          console.log(
            `Удалено ${messageIds.length} сообщений из канала ${channel}.`
          );
        } else {
          console.log(
            `Нет сообщений для удаления в текущем пакете из канала ${channel}.`
          );
        }

        offsetId = messages[messages.length - 1].id;
        await sleep(500); // Задержка для избежания ограничений API Telegram
      }
    } catch (err) {
      console.error(`Ошибка при удалении сообщений из канала ${channel}:`, err);
    }
  }

  console.log(
    `Начинается удаление сообщений из канала: ${(BASE_CHANNEL, MAIN_GROUP)}`
  );
  await deleteMessagesFromChannel(BASE_CHANNEL, MAIN_GROUP);

  console.log("Удаление завершено!");
})();
