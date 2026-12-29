import Link from "next/link";
import { notFound } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  DocumentChatWorkspace,
  type ChatMessageView,
  type DocumentChunkView,
} from "@/components/docs/DocumentChatWorkspace";
import type { CitationItem } from "@/lib/rag/prompt";

interface DocPageProps {
  params: Promise<{ id: string }>;
}

export default async function DocumentDetailPage({ params }: DocPageProps) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  if (!supabase) notFound();

  const { data: doc, error: docError } = await supabase
    .from("documents")
    .select("id, title, file_type, storage_path, page_count, chunk_count, status")
    .eq("id", id)
    .single();

  if (docError || !doc) {
    notFound();
  }

  const { data: rawChunks } = await supabase
    .from("document_chunks")
    .select("id, chunk_index, page_number, content")
    .eq("document_id", doc.id)
    .order("chunk_index", { ascending: true });

  const chunks: DocumentChunkView[] = (rawChunks ?? []).map((c) => ({
    id: c.id as string,
    chunkIndex: c.chunk_index as number,
    pageNumber: c.page_number as number,
    content: c.content as string,
  }));

  const { data: latestConv } = await supabase
    .from("conversations")
    .select("id")
    .eq("document_id", doc.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let initialMessages: ChatMessageView[] = [];
  if (latestConv?.id) {
    const { data: rawMessages } = await supabase
      .from("messages")
      .select("id, role, content, citations, refused")
      .eq("conversation_id", latestConv.id)
      .order("created_at", { ascending: true });

    initialMessages = (rawMessages ?? []).map((m) => ({
      id: m.id as string,
      role: m.role as "user" | "assistant",
      content: m.content as string,
      citations: (m.citations as CitationItem[]) ?? [],
      refused: Boolean(m.refused),
    }));
  }

  let pdfSignedUrl: string | null = null;
  if (doc.file_type === "pdf" && doc.status === "ready" && doc.storage_path) {
    const { data: signed } = await supabase.storage
      .from("documents")
      .createSignedUrl(doc.storage_path as string, 3600);
    pdfSignedUrl = signed?.signedUrl ?? null;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border-subtle pb-4">
        <div>
          <Link
            href="/dashboard"
            className="font-mono text-xs text-accent hover:underline"
          >
            ← Back to documents
          </Link>
          <h1 className="mt-1 font-display text-3xl font-medium tracking-tight text-ink">
            {doc.title}
          </h1>
        </div>
        <span className="font-mono text-xs text-ink-muted">
          {doc.page_count ?? 0} pages · {doc.chunk_count ?? chunks.length} chunks
        </span>
      </div>

      {doc.status !== "ready" ? (
        <div className="rounded-lg border border-border-subtle bg-surface p-6 text-sm text-ink-secondary">
          This document has status <strong>{doc.status}</strong> and is not
          ready for Q&amp;A yet.
        </div>
      ) : (
        <DocumentChatWorkspace
          documentId={doc.id}
          documentTitle={doc.title}
          chunks={chunks}
          pdfSignedUrl={pdfSignedUrl}
          initialConversationId={latestConv?.id ?? null}
          initialMessages={initialMessages}
        />
      )}
    </div>
  );
}
