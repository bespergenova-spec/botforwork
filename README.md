# botforwork

Телеграм-бот на Cloudflare Workers (TypeScript, [grammY](https://grammy.dev), webhook).

## Структура

- `src/index.ts`: принимает запросы от Telegram на `/webhook`
- `src/bot.ts`: команды бота
- `scripts/set-webhook.mjs`: подключает Telegram к воркеру

## Первый запуск

Если PowerShell пишет, что выполнение сценариев отключено, используйте `npm.cmd` и `npx.cmd` вместо `npm` и `npx`.

1. Установить зависимости:

   ```powershell
   npm install
   ```

2. Создать бота у [@BotFather](https://t.me/BotFather) и получить токен.

3. Скопировать `.dev.vars.example` в `.dev.vars` и вписать `BOT_TOKEN` и `WEBHOOK_SECRET`.

4. Войти в Cloudflare:

   ```powershell
   npx wrangler login
   ```

5. Опубликовать воркер. В выводе будет его адрес.

   ```powershell
   npm run deploy
   ```

6. Сохранить те же значения в секретах Cloudflare (каждая команда спросит значение):

   ```powershell
   npx wrangler secret put BOT_TOKEN
   ```

   ```powershell
   npx wrangler secret put WEBHOOK_SECRET
   ```

7. Подключить Telegram к воркеру, подставив адрес из шага 5:

   ```powershell
   npm run set-webhook -- https://botforwork.ПОДДОМЕН.workers.dev
   ```

После этого напишите боту `/start`.

## Разработка

| Команда | Что делает |
| --- | --- |
| `npm run dev` | запускает воркер локально |
| `npm run typecheck` | проверяет типы |
| `npm run deploy` | публикует изменения |
