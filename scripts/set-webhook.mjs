// Сообщает Telegram, на какой адрес присылать сообщения.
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

const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/setWebhook`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    url: new URL("/webhook", workerUrl).href,
    secret_token: WEBHOOK_SECRET,
  }),
});

const result = await response.json();
console.log(result.description ?? result);
process.exit(result.ok ? 0 : 1);
