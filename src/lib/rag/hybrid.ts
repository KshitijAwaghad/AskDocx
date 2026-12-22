export interface RankableChunk {
  id: string;
  content: string;
  similarity: number;
}

const STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "that",
  "this",
  "from",
  "what",
  "when",
  "where",
  "which",
  "how",
  "many",
  "much",
  "does",
  "are",
  "was",
  "were",
  "been",
  "have",
  "into",
  "than",
]);

export function tokenizeForLexical(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9_.-]+/)
    .filter((tok) => tok.length >= 3 && !STOPWORDS.has(tok));
}

export function computeLexicalScore(query: string, content: string): number {
  const queryTokens = tokenizeForLexical(query);
  if (queryTokens.length === 0) return 0;

  const contentTokens = new Set(tokenizeForLexical(content));
  const lowerContent = content.toLowerCase();
  let matches = 0;

  for (const token of queryTokens) {
    const isIdentifier = /[0-9_.-]/.test(token);
    if (contentTokens.has(token) || (isIdentifier && lowerContent.includes(token))) {
      // Boost exact technical identifiers / codes / numbers
      matches += isIdentifier ? 2.0 : 1.0;
    }
  }

  return matches / queryTokens.length;
}

export function rankHybridRRF<T extends RankableChunk>(
  chunks: T[],
  query: string,
  topK: number,
  rrfK = 60
): T[] {
  if (chunks.length === 0) return [];

  const vectorSorted = [...chunks].sort((a, b) => b.similarity - a.similarity);
  const vectorRank = new Map<string, number>();
  vectorSorted.forEach((c, idx) => vectorRank.set(c.id, idx + 1));

  const lexicalScored = chunks
    .map((c) => ({ id: c.id, score: computeLexicalScore(query, c.content) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  const lexicalRank = new Map<string, number>();
  lexicalScored.forEach((x, idx) => lexicalRank.set(x.id, idx + 1));

  return [...chunks]
    .sort((a, b) => {
      const vA = 1 / (rrfK + (vectorRank.get(a.id) ?? chunks.length + 1));
      const lA = lexicalRank.has(a.id)
        ? 1 / (rrfK + lexicalRank.get(a.id)!)
        : 0;

      const vB = 1 / (rrfK + (vectorRank.get(b.id) ?? chunks.length + 1));
      const lB = lexicalRank.has(b.id)
        ? 1 / (rrfK + lexicalRank.get(b.id)!)
        : 0;

      const rrfDiff = vB + lB - (vA + lA);
      return rrfDiff !== 0 ? rrfDiff : b.similarity - a.similarity;
    })
    .slice(0, topK);
}
