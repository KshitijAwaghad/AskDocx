import { google } from "@ai-sdk/google";
import { embed, embedMany } from "ai";

export const EMBEDDING_MODEL_ID = "gemini-embedding-001";
export const EMBEDDING_DIMENSIONS = 768;
const EMBED_BATCH_SIZE = 20;

function ensureGeminiKey() {
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()) {
    throw new Error(
      "GOOGLE_GENERATIVE_AI_API_KEY is not set. Add your free Google AI Studio key to .env.local."
    );
  }
}

export async function embedTexts(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  ensureGeminiKey();

  const model = google.embedding(EMBEDDING_MODEL_ID);
  const allEmbeddings: number[][] = [];

  for (let i = 0; i < texts.length; i += EMBED_BATCH_SIZE) {
    const batch = texts.slice(i, i + EMBED_BATCH_SIZE);
    const { embeddings } = await embedMany({
      model,
      values: batch,
      providerOptions: {
        google: {
          outputDimensionality: EMBEDDING_DIMENSIONS,
        },
      },
    });
    allEmbeddings.push(...embeddings);
  }

  return allEmbeddings;
}

export async function embedQuery(query: string): Promise<number[]> {
  ensureGeminiKey();

  const { embedding } = await embed({
    model: google.embedding(EMBEDDING_MODEL_ID),
    value: query,
    providerOptions: {
      google: {
        outputDimensionality: EMBEDDING_DIMENSIONS,
      },
    },
  });

  return embedding;
}
