import { Composer, type Context } from "grammy";
import { clearState, insertState, loadState, replaceState, type Stored } from "../session.ts";
import { writeDossier } from "./generate.ts";
import { buildQueries, searchWeb } from "./search.ts";
import { splitMessage } from "./text.ts";

export interface DossierDeps {
  ai: Ai;
  db: D1Database;
  /** Ключ поискового сервиса. Без него справку составить нельзя. */
  searchKey?: string;
}

interface State {
  /** working: справка готовится. clarify: бот попросил уточнить запрос и ждёт ответа. */
  step: "working" | "clarify";
  query: string;
  /** Сколько раз бот уже просил уточнить запрос. */
  attempt: number;
  startedAt?: number;
  /** Номер сообщения от Telegram. По нему отличаем повторную доставку того же сообщения. */
  updateId?: number;
}

const MAX_QUERY = 300;
const MAX_CLARIFICATIONS = 2;
const WORKING_STALE_MS = 5 * 60 * 1000;

const HELP =
  "Напишите название компании или ФИО человека, и я подготовлю справку-досье. " +
  "Чтобы не перепутать с тёзками, добавьте БИН или ИНН, либо город.";

const CLARIFY =
  "Не получилось надёжно определить, о ком или о чём речь.\n\n" +
  "Пришлите БИН или ИНН, либо точное наименование: для компании с формой и городом " +
  "(например, ТОО «Ромашка», Алматы), для человека ФИО полностью и компанию или город.\n\n" +
  "Чтобы начать с другого запроса, отправьте /cancel и напишите новый.";

/** Соединяет первый запрос с ответом на просьбу уточнить. */
function refine(original: string, reply: string): string {
  const digits = reply.replace(/\s/g, "");
  // БИН или ИНН: добавляем цифры к исходному запросу.
  if (/^\d{10,12}$/.test(digits)) return `${original} ${digits}`;

  // Точное наименование, в котором есть слово из первого запроса, заменяет его. Остальное (например, город) добавляем.
  const firstWord = original.split(/\s+/)[0]?.toLowerCase();
  if (firstWord && firstWord.length >= 3 && reply.toLowerCase().includes(firstWord)) return reply;
  return `${original} ${reply}`;
}

export function dossierComposer({ ai, db, searchKey }: DossierDeps): Composer<Context> {
  const composer = new Composer<Context>();
  const priv = composer.chatType("private");

  async function askToClarify(ctx: Context, working: State, workingRaw: string): Promise<void> {
    const chatId = ctx.chat!.id;

    if (working.attempt >= MAX_CLARIFICATIONS) {
      await clearState(db, chatId);
      await ctx.reply(
        "К сожалению, надёжных сведений найти не удалось. Проверьте написание или отправьте новый запрос с БИН или ИНН.",
      );
      return;
    }

    const next: State = { step: "clarify", query: working.query, attempt: working.attempt + 1 };
    await replaceState(db, chatId, workingRaw, next);
    await ctx.reply(CLARIFY);
  }

  async function produce(ctx: Context, working: State): Promise<void> {
    const chatId = ctx.chat!.id;
    const workingRaw = JSON.stringify(working);

    await ctx.reply("Ищу сведения и составляю справку. Это займёт до минуты.");

    // Индикатор «печатает» гаснет через 5 секунд, поэтому обновляем его, пока идёт работа.
    const keepTyping = () => ctx.replyWithChatAction("typing").catch(() => undefined);
    void keepTyping();
    const typing = setInterval(keepTyping, 4000);

    try {
      const search = await searchWeb(searchKey, buildQueries(working.query));

      if (search.status !== "ok") {
        await clearState(db, chatId);
        await ctx.reply(
          search.status === "off"
            ? "Поиск в интернете не подключён, поэтому справку составить не могу."
            : "Поиск в интернете сейчас недоступен. Попробуйте позже.",
        );
        return;
      }

      const text = search.hits.length
        ? await writeDossier(ai, { query: working.query, hits: search.hits })
        : null;

      // Если за это время справку отменили или начали заново, результат не отправляем.
      const current: Stored<State> | null = await loadState<State>(db, chatId);
      if (current?.raw !== workingRaw) return;

      if (text === null) {
        await askToClarify(ctx, working, workingRaw);
        return;
      }

      for (const part of splitMessage(text)) {
        await ctx.reply(part, { link_preview_options: { is_disabled: true } });
      }
      await clearState(db, chatId);
    } catch (error) {
      console.error("Не удалось составить справку", error);
      await clearState(db, chatId);

      // 4006: израсходован дневной бесплатный лимит Workers AI.
      await ctx.reply(
        String(error).includes("4006")
          ? "Бесплатный лимит ИИ на сегодня закончился. Попробуйте завтра."
          : "Не получилось составить справку. Отправьте запрос ещё раз.",
      );
    } finally {
      clearInterval(typing);
    }
  }

  priv.command("dossier", (ctx) => ctx.reply(HELP));

  priv.command("cancel", async (ctx) => {
    const had = await loadState<State>(db, ctx.chat.id);
    await clearState(db, ctx.chat.id);
    await ctx.reply(had ? "Отменено. Напишите новый запрос." : "Сейчас нечего отменять.");
  });

  priv.on(["message:text", "message:caption"], async (ctx) => {
    const chatId = ctx.chat.id;
    const text = (ctx.msg.text ?? ctx.msg.caption ?? "").trim();
    if (!text) return;

    if (text.startsWith("/")) {
      await ctx.reply(`Не знаю такой команды. ${HELP}`);
      return;
    }
    if (text.length > MAX_QUERY) {
      await ctx.reply(`Слишком длинный запрос. Напишите короче: название компании или ФИО, можно с БИН или городом.`);
      return;
    }

    const stored = await loadState<State>(db, chatId);

    if (stored?.state.step === "working") {
      // То же сообщение, доставленное Telegram повторно: уже обрабатывается.
      if (stored.state.updateId === ctx.update.update_id) return;

      if (Date.now() - (stored.state.startedAt ?? 0) <= WORKING_STALE_MS) {
        await ctx.reply("Предыдущая справка ещё готовится. Это занимает до минуты.");
        return;
      }
      // Предыдущая попытка оборвалась: начинаем заново с этого сообщения.
    }

    const clarifying = stored?.state.step === "clarify";
    const working: State = {
      step: "working",
      query: clarifying ? refine(stored.state.query, text) : text,
      attempt: clarifying ? stored.state.attempt : 0,
      startedAt: Date.now(),
      updateId: ctx.update.update_id,
    };

    // Занимаем чат. Если не вышло, это же сообщение уже взято в работу другим запросом.
    const claimed = stored
      ? await replaceState(db, chatId, stored.raw, working)
      : await insertState(db, chatId, working);
    if (!claimed) return;

    await produce(ctx, working);
  });

  return composer;
}
