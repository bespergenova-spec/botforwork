import { Bot, InputFile, type BotConfig, type Context } from "grammy";
import { generateImage } from "./image.ts";

export function createBot(token: string, ai: Ai, config?: BotConfig<Context>): Bot {
  const bot = new Bot(token, config);

  bot.command("start", (ctx) =>
    ctx.reply("Привет! Напишите, что нарисовать, и я пришлю картинку."),
  );

  bot.on(["message:text", "message:caption"], async (ctx) => {
    const description = ctx.msg.text ?? ctx.msg.caption ?? "";
    await ctx.replyWithChatAction("upload_photo");

    try {
      const image = await generateImage(ai, description);
      await ctx.replyWithPhoto(new InputFile(image, "image.jpg"));
    } catch (error) {
      console.error("Не удалось нарисовать картинку", error);
      // 4006: израсходован дневной бесплатный лимит Workers AI.
      await ctx.reply(
        String(error).includes("4006")
          ? "На сегодня бесплатный лимит картинок закончился. Попробуйте завтра."
          : "Не получилось нарисовать. Попробуйте другое описание или повторите позже.",
      );
    }
  });

  // Стикеры, голосовые и прочее без текста.
  bot.chatType("private").on("message", (ctx) => ctx.reply("Пришлите описание картинки текстом."));

  bot.catch((err) => {
    console.error("Ошибка при обработке обновления", err.ctx.update.update_id, err.error);
  });

  return bot;
}
