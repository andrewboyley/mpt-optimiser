export type SymbolRow = { symbol: string; name: string; exchange: string; type: string };

export async function searchSymbols(query: string, signal?: AbortSignal): Promise<SymbolRow[]> {
  const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, { signal });
  if (!response.ok) throw new Error(`Search failed (HTTP ${response.status}).`);
  const body = await response.json();
  if (!Array.isArray(body?.results)) throw new Error("Search returned an unexpected shape.");
  return body.results;
}
