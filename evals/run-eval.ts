import fs from "node:fs";
import path from "node:path";
import { google } from "@ai-sdk/google";
import { generateText } from "ai";
import { chunkPages } from "../src/lib/rag/chunk";
import { embedTexts } from "../src/lib/rag/embed";
import { rankHybridRRF } from "../src/lib/rag/hybrid";
import type { RetrievedChunk } from "../src/lib/rag/retrieve";
import {
  buildGroundedUserPrompt,
  CHAT_MODEL_ID,
  GROUNDED_SYSTEM_PROMPT,
  hasSufficientEvidence,
  REFUSAL_MESSAGE,
} from "../src/lib/rag/prompt";
import {
  answerMatchesKeywords,
  cosineSimilarity,
  recallAtK,
  reciprocalRank,
  summarizeEvalResults,
  type EvalCase,
  type EvalCaseResult,
} from "../src/lib/evals/metrics";

interface CorpusDoc {
  id: string;
  title: string;
  pages: { pageNumber: number; content: string }[];
}

interface IndexedChunk {
  id: string;
  documentId: string;
  chunkIndex: number;
  pageNumber: number;
  content: string;
  embedding: number[];
}

function loadLocalEnv() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf-8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const value = trimmed.slice(eqIndex + 1).trim();
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function evaluateMode(params: {
  mode: "baseline" | "hybrid";
  dataset: EvalCase[];
  indexedChunks: IndexedChunk[];
  questionEmbeddings: number[][];
  answerCache: Map<string, { answer: string; refused: boolean }>;
}): Promise<EvalCaseResult[]> {
  const { mode, dataset, indexedChunks, questionEmbeddings, answerCache } = params;
  const results: EvalCaseResult[] = [];
  const TOP_K = 5;

  for (let i = 0; i < dataset.length; i += 1) {
    const item = dataset[i];
    const qEmb = questionEmbeddings[i];

    const docChunks: RetrievedChunk[] = indexedChunks
      .filter((c) => c.documentId === item.documentId)
      .map((c) => ({
        id: c.id,
        documentId: c.documentId,
        chunkIndex: c.chunkIndex,
        pageNumber: c.pageNumber,
        content: c.content,
        similarity: cosineSimilarity(qEmb, c.embedding),
      }));

    const candidates =
      mode === "hybrid"
        ? rankHybridRRF(docChunks, item.question, TOP_K)
        : [...docChunks].sort((a, b) => b.similarity - a.similarity).slice(0, TOP_K);

    const retrievedPages = candidates.map((c) => c.pageNumber);
    const topSimilarity =
      candidates.length > 0
        ? Math.max(...candidates.map((c) => c.similarity))
        : 0;
    const sufficient = hasSufficientEvidence(candidates);

    const cacheKey = `${item.id}:${candidates.map((c) => c.id).join(",")}`;
    let answer = REFUSAL_MESSAGE;
    let refused = true;

    if (sufficient) {
      const cached = answerCache.get(cacheKey);
      if (cached) {
        answer = cached.answer;
        refused = cached.refused;
      } else {
        const { text } = await generateText({
          model: google(CHAT_MODEL_ID),
          system: GROUNDED_SYSTEM_PROMPT,
          prompt: buildGroundedUserPrompt(item.question, candidates),
        });
        answer = text.trim();
        refused = answer
          .toLowerCase()
          .startsWith("i cannot answer this from the uploaded document");
        answerCache.set(cacheKey, { answer, refused });
        await sleep(4300);
      }
    }

    const retrievalHit = recallAtK(retrievedPages, item.expectedPage);
    const rr = reciprocalRank(retrievedPages, item.expectedPage);
    const answerAccurate = item.shouldRefuse
      ? refused
      : !refused && answerMatchesKeywords(answer, item.expectedKeywords);

    results.push({
      id: item.id,
      category: item.category,
      shouldRefuse: item.shouldRefuse,
      refused,
      retrievalHit,
      reciprocalRank: rr,
      answerAccurate,
      topSimilarity: Number(topSimilarity.toFixed(4)),
      answer,
    });
  }

  return results;
}

async function main() {
  loadLocalEnv();
  const compare = process.argv.includes("--compare");

  const corpusPath = path.resolve(process.cwd(), "evals/corpus.json");
  const datasetPath = path.resolve(process.cwd(), "evals/dataset.json");

  const corpus = JSON.parse(fs.readFileSync(corpusPath, "utf-8")) as CorpusDoc[];
  const dataset = JSON.parse(fs.readFileSync(datasetPath, "utf-8")) as EvalCase[];

  console.log(`Loaded ${corpus.length} documents and ${dataset.length} eval cases.`);

  const cachePath = path.resolve(process.cwd(), "evals/.cache-embeddings.json");
  let indexedChunks: IndexedChunk[] = [];
  let questionEmbeddings: number[][] = [];

  if (fs.existsSync(cachePath)) {
    const cached = JSON.parse(fs.readFileSync(cachePath, "utf-8")) as {
      indexedChunks: IndexedChunk[];
      questionEmbeddings: number[][];
    };
    if (cached.questionEmbeddings.length === dataset.length) {
      indexedChunks = cached.indexedChunks;
      questionEmbeddings = cached.questionEmbeddings;
      console.log(
        `Loaded cached embeddings (${indexedChunks.length} chunks, ${questionEmbeddings.length} questions).`
      );
    }
  }

  if (indexedChunks.length === 0) {
    for (const doc of corpus) {
      const chunks = chunkPages(doc.pages);
      const embeddings = await embedTexts(chunks.map((c) => c.content));
      for (let i = 0; i < chunks.length; i += 1) {
        indexedChunks.push({
          id: `${doc.id}-c${chunks[i].chunkIndex}`,
          documentId: doc.id,
          chunkIndex: chunks[i].chunkIndex,
          pageNumber: chunks[i].pageNumber,
          content: chunks[i].content,
          embedding: embeddings[i],
        });
      }
    }

    console.log(`Embedded ${indexedChunks.length} corpus chunks. Embedding questions...`);
    questionEmbeddings = await embedTexts(dataset.map((q) => q.question));
    fs.writeFileSync(
      cachePath,
      JSON.stringify({ indexedChunks, questionEmbeddings })
    );
  }
  const answerCache = new Map<string, { answer: string; refused: boolean }>();

  const baselineResults = await evaluateMode({
    mode: "baseline",
    dataset,
    indexedChunks,
    questionEmbeddings,
    answerCache,
  });
  const baselineSummary = summarizeEvalResults(baselineResults);

  console.log("\n=== Baseline (Vector-Only) Summary ===");
  console.table(baselineSummary);

  if (!compare) {
    const outPath = path.resolve(process.cwd(), "evals/results-baseline.json");
    fs.writeFileSync(
      outPath,
      JSON.stringify(
        { runAt: new Date().toISOString(), summary: baselineSummary, results: baselineResults },
        null,
        2
      )
    );
    console.log(`Saved baseline results to ${outPath}`);
    return;
  }

  const hybridResults = await evaluateMode({
    mode: "hybrid",
    dataset,
    indexedChunks,
    questionEmbeddings,
    answerCache,
  });
  const hybridSummary = summarizeEvalResults(hybridResults);

  console.log("\n=== Hybrid (Vector + Lexical RRF) Summary ===");
  console.table(hybridSummary);

  const outPath = path.resolve(process.cwd(), "evals/results-comparison.json");
  fs.writeFileSync(
    outPath,
    JSON.stringify(
      {
        runAt: new Date().toISOString(),
        baseline: baselineSummary,
        hybrid: hybridSummary,
        baselineResults,
        hybridResults,
      },
      null,
      2
    )
  );
  console.log(`Saved comparison results to ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
