export interface SearchHit {
  title: string;
  url: string;
  content: string;
  /** Оценка релевантности от 0 до 1, которую даёт поисковый сервис. */
  score: number;
}

export type SearchOutcome =
  | { status: "off" }
  | { status: "failed" }
  | { status: "ok"; hits: SearchHit[] };

const MAX_HITS = 8;
const MAX_CONTENT = 700;
// По проверке на реальных запросах: у существующих компаний и людей лучшие результаты получают 0.6 и выше,
// у выдуманных названий не больше 0.15. Всё ниже порога считаем неподходящим.
const MIN_SCORE = 0.35;

/** Два поисковых запроса: сам запрос пользователя и он же с уточнениями про новости и руководство. */
export function buildQueries(query: string): string[] {
  return [query, `${query} руководство новости отзывы биография`];
}

export async function searchWeb(apiKey: string | undefined, queries: string[]): Promise<SearchOutcome> {
  if (!apiKey) return { status: "off" };

  const settled = await Promise.allSettled(queries.map((query) => searchOnce(apiKey, query)));
  const succeeded = settled.filter(
    (result): result is PromiseFulfilledResult<SearchHit[]> => result.status === "fulfilled",
  );

  for (const result of settled) {
    if (result.status === "rejected") console.error("Поиск не удался", String(result.reason));
  }
  if (succeeded.length === 0) return { status: "failed" };

  // Один и тот же адрес из двух запросов берём один раз.
  const seen = new Set<string>();
  const hits = succeeded
    .flatMap((result) => result.value)
    .filter((hit) => hit.score >= MIN_SCORE && !seen.has(hit.url) && seen.add(hit.url))
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_HITS);

  return { status: "ok", hits };
}

async function searchOnce(apiKey: string, query: string): Promise<SearchHit[]> {
  const response = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ query, search_depth: "basic", max_results: 5, topic: "general" }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`Tavily ответил ${response.status}`);

  const data = (await response.json()) as { results?: Partial<SearchHit>[] };
  return (data.results ?? [])
    .filter((hit) => hit.url && hit.content)
    .map((hit) => ({
      title: hit.title ?? hit.url!,
      url: hit.url!,
      content: hit.content!.slice(0, MAX_CONTENT),
      score: hit.score ?? 0,
    }));
}
