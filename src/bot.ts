import { Bot, type BotConfig, type Context } from "grammy";

export function createBot(token: string, config?: BotConfig<Context>): Bot {
  const bot = new Bot(token, config);

  bot.command("start", (ctx) => ctx.reply("Привет! Бот работает."));

  bot.catch((err) => {
    console.error("Ошибка при обработке обновления", err.ctx.update.update_id, err.error);
  });

  return bot;
}
