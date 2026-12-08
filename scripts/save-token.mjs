// Берёт токен бота из буфера обмена (Windows), записывает его в .dev.vars и в секреты Cloudflare.
// Токен нигде не выводится на экран.
// Запуск: скопируйте токен у @BotFather, затем выполните  node scripts/save-token.mjs

import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const projectDir = fileURLToPath(new URL("..", import.meta.url));
const varsFile = fileURLToPath(new URL("../.dev.vars", import.meta.url));
const wrangler = fileURLToPath(new URL("../node_modules/wrangler/bin/wrangler.js", import.meta.url));

const powershell = (command) =>
  execFileSync("powershell.exe", ["-NoProfile", "-Command", command], { encoding: "utf8" });

const isToken = (value) => /^\d+:[A-Za-z0-9_-]{30,}$/.test(value ?? "");

const previous = existsSync(varsFile) ? readFileSync(varsFile, "utf8") : "";
const saved = (name) => previous.match(new RegExp(`^${name}=(\\S+)`, "m"))?.[1];

const clipboard = powershell("Get-Clipboard -Raw").trim();
const fromClipboard = isToken(clipboard);
const token = fromClipboard ? clipboard : saved("BOT_TOKEN");

if (!isToken(token)) {
  console.error("В буфере обмена нет токена бота. Скопируйте его у @BotFather и запустите команду ещё раз.");
  process.exit(1);
}

// Уже заданный секрет вебхука сохраняем, иначе создаём новый.
const secret = saved("WEBHOOK_SECRET") ?? randomBytes(32).toString("hex");

writeFileSync(varsFile, `BOT_TOKEN=${token}\nWEBHOOK_SECRET=${secret}\n`);

if (fromClipboard) {
  console.log("Токен из буфера обмена записан в .dev.vars");
  powershell("Set-Clipboard -Value $null");
  console.log("Буфер обмена очищен");
} else {
  console.log("В буфере токена нет, беру сохранённый в .dev.vars");
}

console.log("Отправляю секреты в Cloudflare...");
// Без ввода с клавиатуры wrangler сам отвечает «да» на вопрос о создании воркера.
// Интерактивный вопрос падал с ошибкой при нажатии некоторых клавиш.
const upload = spawnSync(process.execPath, [wrangler, "secret", "bulk", ".dev.vars"], {
  cwd: projectDir,
  stdio: ["ignore", "inherit", "inherit"],
});
process.exit(upload.status ?? 1);
