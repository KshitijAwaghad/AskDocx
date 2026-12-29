import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  answerMatchesKeywords,
  cosineSimilarity,
  recallAtK,
  reciprocalRank,
  summarizeEvalResults,
  type EvalCase,
} from "@/lib/evals/metrics";

interface CorpusDoc {
  id: string;
  pages: { pageNumber: number; content: string }[];
}

describe("evaluation metrics", () => {
  it("computes cosine similarity accurately", () => {
    expect(cosineSimilarity([1, 0], [1, 0])).toBeCloseTo(1);
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0);
    expect(cosineSimilarity([], [])).toBe(0);
  });

  it("computes Recall@K, MRR@K, and keyword matching", () => {
    expect(recallAtK([2, 3, 1], 3)).toBe(true);
    expect(recallAtK([2, 4, 5], 3)).toBe(false);
    expect(reciprocalRank([2, 3, 1], 3)).toBeCloseTo(0.5);
    expect(reciprocalRank([2, 4, 5], 3)).toBe(0);
    expect(answerMatchesKeywords("SLA credits totaled $12,500.", ["$12,500"])).toBe(
      true
    );
  });

  it("summarizes answerable and unanswerable accuracy separately", () => {
    const summary = summarizeEvalResults([
      {
        id: "q1",
        category: "factual",
        shouldRefuse: false,
        refused: false,
        retrievalHit: true,
        reciprocalRank: 1,
        answerAccurate: true,
        topSimilarity: 0.85,
        answer: "ok",
      },
      {
        id: "q2",
        category: "unanswerable",
        shouldRefuse: true,
        refused: true,
        retrievalHit: true,
        reciprocalRank: 0,
        answerAccurate: true,
        topSimilarity: 0.3,
        answer: "refused",
      },
    ]);

    expect(summary).toEqual({
      totalCases: 2,
      answerableCases: 1,
      unanswerableCases: 1,
      recallAtK: 1,
      mrrAtK: 1,
      answerAccuracy: 1,
      refusalAccuracy: 1,
    });
  });
});

describe("evaluation dataset integrity", () => {
  it("contains 30 to 50 valid questions referencing existing corpus pages", () => {
    const corpus = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), "evals/corpus.json"), "utf-8")
    ) as CorpusDoc[];
    const dataset = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), "evals/dataset.json"), "utf-8")
    ) as EvalCase[];

    expect(dataset.length).toBeGreaterThanOrEqual(30);
    expect(dataset.length).toBeLessThanOrEqual(50);

    const docPages = new Map(
      corpus.map((d) => [d.id, new Set(d.pages.map((p) => p.pageNumber))])
    );

    for (const item of dataset) {
      const pages = docPages.get(item.documentId);
      expect(pages).toBeDefined();
      if (!item.shouldRefuse) {
        expect(item.expectedPage).not.toBeNull();
        expect(pages!.has(item.expectedPage!)).toBe(true);
        expect(item.expectedKeywords.length).toBeGreaterThan(0);
      } else {
        expect(item.expectedPage).toBeNull();
      }
    }
  });

  it("includes a 50+ page large-corpus benchmark with 30 queries", () => {
    const largeCorpus = JSON.parse(
      fs.readFileSync(
        path.resolve(process.cwd(), "evals/corpus-large.json"),
        "utf-8"
      )
    ) as CorpusDoc[];
    const largeDataset = JSON.parse(
      fs.readFileSync(
        path.resolve(process.cwd(), "evals/dataset-large.json"),
        "utf-8"
      )
    ) as EvalCase[];

    expect(largeCorpus[0].pages.length).toBeGreaterThanOrEqual(50);
    expect(largeDataset.length).toBe(30);
  });
});
