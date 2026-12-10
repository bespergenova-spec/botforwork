import { InputFile, type Context } from "grammy";

// Самая дешёвая модель картинок в каталоге Workers AI на декабрь 2026.
const IMAGE_MODEL = "@cf/black-forest-labs/flux-1-schnell";
const TRANSLATE_MODEL = "@cf/meta/m2m100-1.2b";

/** Рисует картинку по описанию и возвращает её в формате JPEG. */
export async function generateImage(ai: Ai, description: string): Promise<Uint8Array> {
  const prompt = (await toEnglish(ai, description)).slice(0, 2048);
  const { image } = await ai.run(IMAGE_MODEL, { prompt, steps: 4 });
  if (!image) throw new Error("Модель не вернула картинку");
  return Uint8Array.from(atob(image), (char) => char.charCodeAt(0));
}

// Модель картинок плохо понимает русский, поэтому кириллицу сначала переводим.
async function toEnglish(ai: Ai, text: string): Promise<string> {
  if (!/\p{Script=Cyrillic}/u.test(text)) return text;

  const result = await ai.run(TRANSLATE_MODEL, { text, source_lang: "ru", target_lang: "en" });
  return ("translated_text" in result && result.translated_text) || text;
}

/** Рисует картинку и отправляет её в чат. При ошибке пишет понятное сообщение. */
export async function replyWithImage(ctx: Context, ai: Ai, description: string): Promise<void> {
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
}
