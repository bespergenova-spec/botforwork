// Сообщает Telegram, на какой адрес присылать сообщения, и обновляет меню команд бота.
// Запуск: npm run set-webhook -- https://botforwork.<поддомен>.workers.dev

const { BOT_TOKEN, WEBHOOK_SECRET } = process.env;
const workerUrl = process.argv[2];

if (!BOT_TOKEN || !WEBHOOK_SECRET) {
  console.error("Заполните BOT_TOKEN и WEBHOOK_SECRET в файле .dev.vars");
  process.exit(1);
}

if (!workerUrl?.startsWith("https://")) {
  console.error("Укажите адрес воркера: npm run set-webhook -- https://...workers.dev");
  process.exit(1);
}

async function call(method, body) {
  const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  console.log(`${method}: ${result.ok ? "готово" : (result.description ?? JSON.stringify(result))}`);
  return result.ok;
}

const webhookOk = await call("setWebhook", {
  url: new URL("/webhook", workerUrl).href,
  secret_token: WEBHOOK_SECRET,
});

const commandsOk = await call("setMyCommands", {
  commands: [
    { command: "image", description: "Нарисовать картинку: /image описание" },
    { command: "cancel", description: "Отменить уточнение и начать заново" },
  ],
});

process.exit(webhookOk && commandsOk ? 0 : 1);
