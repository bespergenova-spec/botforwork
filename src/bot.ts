import { Bot, type BotConfig, type Context } from "grammy";
import { dossierComposer, type DossierDeps } from "./dossier/flow.ts";
import { replyWithImage } from "./image.ts";

export function createBot(token: string, deps: DossierDeps, config?: BotConfig<Context>): Bot {
  const bot = new Bot(token, config);

  bot.command("start", (ctx) =>
    ctx.reply(
      "Привет! Напишите название компании или ФИО человека, и я сразу подготовлю справку-досье. " +
        "Чтобы не перепутать с тёзками, добавьте БИН или ИНН, либо город.\n\n" +
        "Картинку можно получить командой /image с описанием, например: /image жираф в шляпе",
    ),
  );

  bot.command("image", async (ctx) => {
    const description = ctx.match.trim();
    if (!description) {
      await ctx.reply("Напишите описание после команды, например: /image жираф в шляпе");
      return;
    }
    await replyWithImage(ctx, deps.ai, description);
  });

  // В личной переписке любой текст это запрос на справку.
  bot.use(dossierComposer(deps));

  // Стикеры, голосовые и прочее без текста.
  bot.chatType("private").on("message", (ctx) =>
    ctx.reply("Пришлите текстом название компании или ФИО человека."),
  );

  bot.catch((err) => {
    console.error("Ошибка при обработке обновления", err.ctx.update.update_id, err.error);
  });

  return bot;
}
