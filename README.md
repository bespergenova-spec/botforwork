# botforwork

Телеграм-бот на Cloudflare Workers (TypeScript, [grammY](https://grammy.dev), webhook).

## Структура

- `src/index.ts`: принимает запросы от Telegram на `/webhook`
- `src/bot.ts`: команды бота
- `src/image.ts`: генерация картинок через Workers AI (`flux-1-schnell`, русские запросы переводятся на английский)
- `scripts/save-token.mjs`: сохраняет токен из буфера обмена
- `scripts/set-webhook.mjs`: подключает Telegram к воркеру

## Первый запуск

Если PowerShell пишет, что выполнение сценариев отключено, используйте `npm.cmd` и `npx.cmd` вместо `npm` и `npx`.

1. Установить зависимости:

   ```powershell
   npm install
   ```

2. Создать бота у [@BotFather](https://t.me/BotFather) и получить токен.

3. Войти в Cloudflare:

   ```powershell
   npx wrangler login
   ```

4. Скопировать токен в буфер обмена и сохранить его (Windows):

   ```powershell
   node scripts/save-token.mjs
   ```

   Скрипт запишет `BOT_TOKEN` и случайный `WEBHOOK_SECRET` в `.dev.vars` и в секреты Cloudflare. Вручную то же самое: скопировать `.dev.vars.example` в `.dev.vars`, заполнить и выполнить `npx wrangler secret bulk .dev.vars`.

5. Опубликовать воркер. В выводе будет его адрес.

   ```powershell
   npm run deploy
   ```

6. Подключить Telegram к воркеру, подставив адрес из шага 5:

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
