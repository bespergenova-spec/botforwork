import { webhookCallback } from "grammy";
import { createBot } from "./bot.ts";

interface Env {
  BOT_TOKEN: string;
  WEBHOOK_SECRET: string;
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

    handleUpdate ??= webhookCallback(createBot(env.BOT_TOKEN), "cloudflare-mod", {
      secretToken: env.WEBHOOK_SECRET,
    });

    return handleUpdate(request);
  },
} satisfies ExportedHandler<Env>;
