import type { SupabaseClient } from "@supabase/supabase-js";
import { embedQuery } from "@/lib/rag/embed";

export interface RetrievedChunk {
  id: string;
  documentId: string;
  chunkIndex: number;
  pageNumber: number;
  content: string;
  similarity: number;
}

interface RawMatchRow {
  id: string;
  document_id: string;
  chunk_index: number;
  page_number: number;
  content: string;
  similarity: number;
}

export async function retrieveDocumentChunks(params: {
  supabase: SupabaseClient;
  documentId: string;
  query: string;
  topK?: number;
}): Promise<RetrievedChunk[]> {
  const { supabase, documentId, query, topK = 5 } = params;
  const queryEmbedding = await embedQuery(query);
  const serializedEmbedding = JSON.stringify(queryEmbedding);

  const hybridRes = await supabase.rpc("match_document_chunks_hybrid", {
    query_text: query,
    query_embedding: serializedEmbedding,
    match_document_id: documentId,
    match_count: topK,
  });

  if (!hybridRes.error && hybridRes.data) {
    return (hybridRes.data as RawMatchRow[]).map((row) => ({
      id: row.id,
      documentId: row.document_id,
      chunkIndex: row.chunk_index,
      pageNumber: row.page_number,
      content: row.content,
      similarity: Number(row.similarity),
    }));
  }

  // Fallback to vector-only RPC if hybrid migration hasn't been applied yet.
  const { data, error } = await supabase.rpc("match_document_chunks", {
    query_embedding: serializedEmbedding,
    match_document_id: documentId,
    match_count: topK,
  });

  if (error) {
    throw new Error(`Vector search failed: ${error.message}`);
  }

  return ((data ?? []) as RawMatchRow[]).map((row) => ({
    id: row.id,
    documentId: row.document_id,
    chunkIndex: row.chunk_index,
    pageNumber: row.page_number,
    content: row.content,
    similarity: Number(row.similarity),
  }));
}
