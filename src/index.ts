import { webhookCallback } from "grammy";
import { createBot } from "./bot.ts";

interface Env {
  BOT_TOKEN: string;
  WEBHOOK_SECRET: string;
  AI: Ai;
  DB: D1Database;
  /** Ключ поискового сервиса Tavily. Не обязателен. */
  TAVILY_API_KEY?: string;
}

// Один обработчик на всё время жизни воркера, чтобы не запрашивать getMe на каждое сообщение.
let handleUpdate: ((request: Request) => Promise<Response>) | undefined;

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    if (request.method !== "POST" || pathname !== "/webhook") {
      return new Response("Not found", { status: 404 });
    }

    // Без секрета любой, кто знает адрес, мог бы слать боту поддельные сообщения.
    if (!env.BOT_TOKEN || !env.WEBHOOK_SECRET) {
      console.error("Не заданы секреты BOT_TOKEN и WEBHOOK_SECRET");
      return new Response("Server is not configured", { status: 500 });
    }

    handleUpdate ??= webhookCallback(
      createBot(env.BOT_TOKEN, { ai: env.AI, db: env.DB, searchKey: env.TAVILY_API_KEY }),
      "cloudflare-mod",
      {
        secretToken: env.WEBHOOK_SECRET,
        // Картинка или справка могут готовиться дольше стандартных 10 секунд.
        // По истечении времени отвечаем 200, чтобы Telegram не присылал то же сообщение повторно.
        timeoutMilliseconds: 55_000,
        onTimeout: "return",
      },
    );

    return handleUpdate(request);
  },
} satisfies ExportedHandler<Env>;
