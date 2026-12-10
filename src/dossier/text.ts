const LIMIT = 4000;

/** Делит длинный текст на сообщения для Telegram (до 4096 знаков), стараясь резать по пустым строкам. */
export function splitMessage(text: string, limit = LIMIT): string[] {
  const parts: string[] = [];
  let current = "";

  const push = () => {
    if (current.trim()) parts.push(current.trim());
    current = "";
  };

  for (const block of text.split("\n\n")) {
    for (let rest = block; rest.length > 0; ) {
      const piece = rest.slice(0, limit);
      rest = rest.slice(limit);

      if (current && current.length + piece.length + 2 > limit) push();
      current += (current ? "\n\n" : "") + piece;
    }
  }
  push();

  return parts;
}
