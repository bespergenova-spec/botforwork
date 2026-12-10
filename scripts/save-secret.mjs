// Берёт секрет из буфера обмена (Windows), записывает его в .dev.vars и в секреты Cloudflare.
// Значение нигде не выводится на экран.
//
// Скопируйте значение, затем выполните:
//   node scripts/save-secret.mjs BOT_TOKEN        токен бота от @BotFather
//   node scripts/save-secret.mjs TAVILY_API_KEY   ключ поиска Tavily

import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const projectDir = fileURLToPath(new URL("..", import.meta.url));
const varsFile = fileURLToPath(new URL("../.dev.vars", import.meta.url));
const wrangler = fileURLToPath(new URL("../node_modules/wrangler/bin/wrangler.js", import.meta.url));

// Как выглядит правильное значение каждого секрета.
const formats = {
  BOT_TOKEN: /^\d+:[A-Za-z0-9_-]{30,}$/,
  TAVILY_API_KEY: /^tvly-[A-Za-z0-9_-]{16,}$/,
};

const name = process.argv[2] ?? "BOT_TOKEN";
const format = formats[name];
if (!format) {
  console.error(`Неизвестный секрет «${name}». Допустимо: ${Object.keys(formats).join(", ")}`);
  process.exit(1);
}

const powershell = (command) =>
  execFileSync("powershell.exe", ["-NoProfile", "-Command", command], { encoding: "utf8" });

// .dev.vars: строки вида ИМЯ=значение.
const vars = {};
if (existsSync(varsFile)) {
  for (const line of readFileSync(varsFile, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Z_]+)=(\S+)/);
    if (match) vars[match[1]] = match[2];
  }
}

const clipboard = powershell("Get-Clipboard -Raw").trim();
const fromClipboard = format.test(clipboard);

if (fromClipboard) {
  vars[name] = clipboard;
} else if (!format.test(vars[name] ?? "")) {
  console.error(`В буфере обмена нет значения для ${name}. Скопируйте его и запустите команду ещё раз.`);
  process.exit(1);
}

// Секрет вебхука нужен всегда: сохраняем уже заданный, иначе создаём новый.
vars.WEBHOOK_SECRET ??= randomBytes(32).toString("hex");

writeFileSync(
  varsFile,
  Object.entries(vars)
    .map(([key, value]) => `${key}=${value}\n`)
    .join(""),
);

if (fromClipboard) {
  console.log(`${name} из буфера обмена записан в .dev.vars`);
  powershell("Set-Clipboard -Value $null");
  console.log("Буфер обмена очищен");
} else {
  console.log(`В буфере нет нового значения, беру сохранённое в .dev.vars (${name})`);
}

console.log("Отправляю секреты в Cloudflare...");
// Без ввода с клавиатуры wrangler сам отвечает «да» на вопрос о создании воркера.
// Интерактивный вопрос падал с ошибкой при нажатии некоторых клавиш.
const upload = spawnSync(process.execPath, [wrangler, "secret", "bulk", ".dev.vars"], {
  cwd: projectDir,
  stdio: ["ignore", "inherit", "inherit"],
});
process.exit(upload.status ?? 1);
