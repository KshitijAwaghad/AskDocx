import type { SupabaseClient } from "@supabase/supabase-js";
import { embedQuery } from "@/lib/rag/embed";

export interface RetrievedChunk {
  id: string;
  documentId: string;
  documentTitle?: string;
  chunkIndex: number;
  pageNumber: number;
  content: string;
  similarity: number;
}

interface RawMatchRow {
  id: string;
  document_id: string;
  document_title?: string;
  chunk_index: number;
  page_number: number;
  content: string;
  similarity: number;
}

function mapRow(row: RawMatchRow): RetrievedChunk {
  return {
    id: row.id,
    documentId: row.document_id,
    documentTitle: row.document_title,
    chunkIndex: row.chunk_index,
    pageNumber: row.page_number,
    content: row.content,
    similarity: Number(row.similarity),
  };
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
    return (hybridRes.data as RawMatchRow[]).map(mapRow);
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

  return ((data ?? []) as RawMatchRow[]).map(mapRow);
}

export async function retrieveCrossDocumentChunks(params: {
  supabase: SupabaseClient;
  query: string;
  documentIds?: string[];
  topK?: number;
}): Promise<RetrievedChunk[]> {
  const { supabase, query, documentIds, topK = 6 } = params;
  const queryEmbedding = await embedQuery(query);
  const serializedEmbedding = JSON.stringify(queryEmbedding);

  const { data, error } = await supabase.rpc("match_all_documents_hybrid", {
    query_text: query,
    query_embedding: serializedEmbedding,
    match_document_ids:
      documentIds && documentIds.length > 0 ? documentIds : null,
    match_count: topK,
  });

  if (error) {
    throw new Error(`Cross-document search failed: ${error.message}`);
  }

  return ((data ?? []) as RawMatchRow[]).map(mapRow);
}
