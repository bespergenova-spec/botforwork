// Хранение состояния диалога в D1. Воркер не помнит ничего между запросами,
// поэтому «на каком вопросе остановились» записываем в базу.

const TTL_MS = 2 * 60 * 60 * 1000;

export interface Stored<T> {
  state: T;
  /** Состояние в том виде, в котором оно лежит в базе. Нужно для replaceState. */
  raw: string;
}

export async function loadState<T>(db: D1Database, chatId: number): Promise<Stored<T> | null> {
  const row = await db
    .prepare("SELECT state FROM sessions WHERE chat_id = ? AND updated_at > ?")
    .bind(chatId, Date.now() - TTL_MS)
    .first<{ state: string }>();
  return row ? { state: JSON.parse(row.state) as T, raw: row.state } : null;
}

export async function saveState(db: D1Database, chatId: number, state: unknown): Promise<void> {
  await db
    .prepare(
      "INSERT INTO sessions (chat_id, state, updated_at) VALUES (?1, ?2, ?3) " +
        "ON CONFLICT(chat_id) DO UPDATE SET state = ?2, updated_at = ?3",
    )
    .bind(chatId, JSON.stringify(state), Date.now())
    .run();
}

/** Создаёт состояние, только если для чата его ещё нет (или оно устарело). Так запрос не обработается дважды. */
export async function insertState(db: D1Database, chatId: number, state: unknown): Promise<boolean> {
  const now = Date.now();
  const result = await db
    .prepare(
      "INSERT INTO sessions (chat_id, state, updated_at) VALUES (?1, ?2, ?3) " +
        "ON CONFLICT(chat_id) DO UPDATE SET state = ?2, updated_at = ?3 WHERE sessions.updated_at <= ?4",
    )
    .bind(chatId, JSON.stringify(state), now, now - TTL_MS)
    .run();
  return result.meta.changes > 0;
}

/**
 * Меняет состояние, только если оно ещё равно expectedRaw.
 * Так повторная доставка одного и того же сообщения от Telegram не запускает работу дважды.
 */
export async function replaceState(
  db: D1Database,
  chatId: number,
  expectedRaw: string,
  next: unknown,
): Promise<boolean> {
  const result = await db
    .prepare("UPDATE sessions SET state = ?, updated_at = ? WHERE chat_id = ? AND state = ?")
    .bind(JSON.stringify(next), Date.now(), chatId, expectedRaw)
    .run();
  return result.meta.changes > 0;
}

export async function clearState(db: D1Database, chatId: number): Promise<void> {
  await db.prepare("DELETE FROM sessions WHERE chat_id = ?").bind(chatId).run();
}
