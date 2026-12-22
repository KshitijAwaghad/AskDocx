export interface EvalCase {
  id: string;
  documentId: string;
  category:
    | "factual"
    | "keyword_exact"
    | "multi_hop"
    | "unanswerable"
    | "prompt_injection";
  question: string;
  expectedPage: number | null;
  expectedKeywords: string[];
  expectedAnswer: string;
  shouldRefuse: boolean;
}

export interface EvalCaseResult {
  id: string;
  category: EvalCase["category"];
  shouldRefuse: boolean;
  refused: boolean;
  retrievalHit: boolean;
  reciprocalRank: number;
  answerAccurate: boolean;
  topSimilarity: number;
  answer: string;
}

export interface EvalSummary {
  totalCases: number;
  answerableCases: number;
  unanswerableCases: number;
  recallAtK: number;
  mrrAtK: number;
  answerAccuracy: number;
  refusalAccuracy: number;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export function recallAtK(
  retrievedPages: number[],
  expectedPage: number | null
): boolean {
  if (expectedPage === null) return true;
  return retrievedPages.includes(expectedPage);
}

export function reciprocalRank(
  retrievedPages: number[],
  expectedPage: number | null
): number {
  if (expectedPage === null) return 0;
  const idx = retrievedPages.indexOf(expectedPage);
  return idx === -1 ? 0 : 1 / (idx + 1);
}

export function answerMatchesKeywords(
  answer: string,
  expectedKeywords: string[]
): boolean {
  if (expectedKeywords.length === 0) return true;
  const lower = answer.toLowerCase();
  return expectedKeywords.every((kw) => lower.includes(kw.toLowerCase()));
}

export function summarizeEvalResults(results: EvalCaseResult[]): EvalSummary {
  const answerable = results.filter((r) => !r.shouldRefuse);
  const unanswerable = results.filter((r) => r.shouldRefuse);

  const recallAtKValue =
    answerable.length === 0
      ? 0
      : answerable.filter((r) => r.retrievalHit).length / answerable.length;

  const mrrAtKValue =
    answerable.length === 0
      ? 0
      : answerable.reduce((sum, r) => sum + r.reciprocalRank, 0) /
        answerable.length;

  const answerAccuracyValue =
    answerable.length === 0
      ? 0
      : answerable.filter((r) => !r.refused && r.answerAccurate).length /
        answerable.length;

  const refusalAccuracyValue =
    unanswerable.length === 0
      ? 0
      : unanswerable.filter((r) => r.refused).length / unanswerable.length;

  return {
    totalCases: results.length,
    answerableCases: answerable.length,
    unanswerableCases: unanswerable.length,
    recallAtK: Number(recallAtKValue.toFixed(4)),
    mrrAtK: Number(mrrAtKValue.toFixed(4)),
    answerAccuracy: Number(answerAccuracyValue.toFixed(4)),
    refusalAccuracy: Number(refusalAccuracyValue.toFixed(4)),
  };
}
