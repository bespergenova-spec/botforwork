# botforwork

Телеграм-бот на Cloudflare Workers (TypeScript, [grammY](https://grammy.dev), webhook).

## Что умеет бот

- **Справка-досье.** Любой текст в личной переписке (название компании, ФИО, БИН или ИНН, можно с городом) бот сразу превращает в справку: ищет открытые сведения в интернете (Tavily) и составляет текст (Workers AI, `glm-4.7-flash`). В справку попадают только найденные источники, ничего не додумывается, ссылки приводятся в конце. Для человека берутся только публичные профессиональные сведения. Без ключа Tavily справку составить нельзя.
- **Уточнение.** Если по запросу ничего надёжного не нашлось или найдено несколько тёзок, бот просит прислать БИН или ИНН, либо точное наименование. Уточнить можно дважды, `/cancel` начинает заново.
- **Картинки** (`/image описание`, Workers AI `flux-1-schnell`). Русские описания переводятся на английский.

## Структура

- `src/index.ts`: принимает запросы от Telegram на `/webhook`
- `src/bot.ts`: команды бота
- `src/image.ts`: генерация картинок
- `src/session.ts`: состояние в базе D1 (идёт ли справка, ждёт ли бот уточнения)
- `src/dossier/flow.ts`: ход работы: запрос, поиск, справка или просьба уточнить
- `src/dossier/search.ts`: поисковые запросы, обращение к Tavily, отсев неподходящих результатов
- `src/dossier/generate.ts`: правила и текст запроса к модели (здесь меняется состав справки)
- `migrations/`: схема базы D1
- `scripts/save-secret.mjs`: сохраняет секрет из буфера обмена
- `scripts/set-webhook.mjs`: подключает Telegram к воркеру и обновляет меню команд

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

4. Создать базу для состояния диалога. Выданный `database_id` вписать в `wrangler.jsonc`, затем создать таблицу:

   ```powershell
   npx wrangler d1 create botforwork
   ```

   ```powershell
   npx wrangler d1 migrations apply botforwork --remote
   ```

5. Скопировать токен в буфер обмена и сохранить его (Windows):

   ```powershell
   node scripts/save-secret.mjs BOT_TOKEN
   ```

   Скрипт запишет `BOT_TOKEN` и случайный `WEBHOOK_SECRET` в `.dev.vars` и в секреты Cloudflare. Вручную то же самое: скопировать `.dev.vars.example` в `.dev.vars`, заполнить и выполнить `npx wrangler secret bulk .dev.vars`.

6. Для поиска в справке: зарегистрироваться на [app.tavily.com](https://app.tavily.com) (бесплатно 1000 запросов в месяц, карта не нужна), скопировать ключ и сохранить:

   ```powershell
   node scripts/save-secret.mjs TAVILY_API_KEY
   ```

   Одна справка тратит 2 запроса.

7. Опубликовать воркер. В выводе будет его адрес.

   ```powershell
   npm run deploy
   ```

8. Подключить Telegram к воркеру, подставив адрес из шага 7:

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
| `npx wrangler d1 migrations apply botforwork --local` | создаёт таблицу в локальной базе для `npm run dev` |

Бесплатный лимит Workers AI общий: 10 000 нейронов в день. Одна справка стоит около 60 нейронов, одна картинка около 60.
