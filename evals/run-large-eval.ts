import fs from "node:fs";
import path from "node:path";
import { chunkPages } from "../src/lib/rag/chunk";
import { embedTexts } from "../src/lib/rag/embed";
import { rankHybridRRF } from "../src/lib/rag/hybrid";
import {
  cosineSimilarity,
  recallAtK,
  reciprocalRank,
  type EvalCase,
} from "../src/lib/evals/metrics";
import { hasSufficientEvidence } from "../src/lib/rag/prompt";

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

function scoreMode(
  mode: "baseline" | "hybrid",
  dataset: EvalCase[],
  indexedChunks: IndexedChunk[],
  questionEmbeddings: number[][]
) {
  const answerable = dataset.filter((d) => !d.shouldRefuse);
  const unanswerable = dataset.filter((d) => d.shouldRefuse);

  let hitsAt3 = 0;
  let hitsAt5 = 0;
  let mrrAt5Sum = 0;
  let refusedCorrect = 0;

  for (let i = 0; i < dataset.length; i += 1) {
    const item = dataset[i];
    const qEmb = questionEmbeddings[i];

    const scored = indexedChunks.map((c) => ({
      id: c.id,
      documentId: c.documentId,
      chunkIndex: c.chunkIndex,
      pageNumber: c.pageNumber,
      content: c.content,
      similarity: cosineSimilarity(qEmb, c.embedding),
    }));

    const top5 =
      mode === "hybrid"
        ? rankHybridRRF(scored, item.question, 5)
        : [...scored].sort((a, b) => b.similarity - a.similarity).slice(0, 5);

    const top3Pages = top5.slice(0, 3).map((c) => c.pageNumber);
    const top5Pages = top5.map((c) => c.pageNumber);

    if (!item.shouldRefuse) {
      if (recallAtK(top3Pages, item.expectedPage)) hitsAt3 += 1;
      if (recallAtK(top5Pages, item.expectedPage)) hitsAt5 += 1;
      mrrAt5Sum += reciprocalRank(top5Pages, item.expectedPage);
    } else {
      if (!hasSufficientEvidence(top5)) refusedCorrect += 1;
    }
  }

  return {
    pages: indexedChunks.length,
    answerable: answerable.length,
    recallAt3: Number((hitsAt3 / answerable.length).toFixed(4)),
    recallAt5: Number((hitsAt5 / answerable.length).toFixed(4)),
    mrrAt5: Number((mrrAt5Sum / answerable.length).toFixed(4)),
    refusalGateAccuracy: Number((refusedCorrect / unanswerable.length).toFixed(4)),
  };
}

async function main() {
  loadLocalEnv();

  const corpus = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), "evals/corpus-large.json"), "utf-8")
  ) as CorpusDoc[];
  const dataset = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), "evals/dataset-large.json"), "utf-8")
  ) as EvalCase[];

  const cachePath = path.resolve(
    process.cwd(),
    "evals/.cache-large-embeddings.json"
  );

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
    }
  }

  if (indexedChunks.length === 0) {
    const chunks = chunkPages(corpus[0].pages);
    console.log(`Embedding ${chunks.length} pages + ${dataset.length} queries...`);
    const chunkEmbeddings = await embedTexts(chunks.map((c) => c.content));
    indexedChunks = chunks.map((c, idx) => ({
      id: `${corpus[0].id}-c${c.chunkIndex}`,
      documentId: corpus[0].id,
      chunkIndex: c.chunkIndex,
      pageNumber: c.pageNumber,
      content: c.content,
      embedding: chunkEmbeddings[idx],
    }));
    questionEmbeddings = await embedTexts(dataset.map((q) => q.question));
    fs.writeFileSync(
      cachePath,
      JSON.stringify({ indexedChunks, questionEmbeddings })
    );
  }

  const baseline = scoreMode("baseline", dataset, indexedChunks, questionEmbeddings);
  const hybrid = scoreMode("hybrid", dataset, indexedChunks, questionEmbeddings);

  console.log("\n=== 54-Page Retrieval Benchmark (Vector-Only vs Hybrid RRF) ===");
  console.table({ baseline, hybrid });

  fs.writeFileSync(
    path.resolve(process.cwd(), "evals/results-large-comparison.json"),
    JSON.stringify({ runAt: new Date().toISOString(), baseline, hybrid }, null, 2)
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
