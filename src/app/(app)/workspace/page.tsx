import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  CrossDocWorkspace,
  type WorkspaceDocOption,
  type WorkspaceMessageView,
} from "@/components/docs/CrossDocWorkspace";
import type { CitationItem } from "@/lib/rag/prompt";

export default async function WorkspacePage() {
  const supabase = await createSupabaseServerClient();

  let readyDocs: WorkspaceDocOption[] = [];
  let initialConversationId: string | null = null;
  let initialMessages: WorkspaceMessageView[] = [];

  if (supabase) {
    const { data: docsData } = await supabase
      .from("documents")
      .select("id, title, page_count, chunk_count")
      .eq("status", "ready")
      .order("created_at", { ascending: false });

    readyDocs = (docsData ?? []).map((d) => ({
      id: d.id as string,
      title: d.title as string,
      pageCount: d.page_count as number | null,
      chunkCount: d.chunk_count as number | null,
    }));

    const { data: latestConv } = await supabase
      .from("conversations")
      .select("id")
      .is("document_id", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (latestConv?.id) {
      initialConversationId = latestConv.id as string;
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
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border-subtle pb-4">
        <div>
          <Link
            href="/dashboard"
            className="font-mono text-xs text-accent hover:underline"
          >
            ← Back to documents
          </Link>
          <h1 className="mt-1 font-display text-3xl font-medium tracking-tight text-ink">
            Cross-Document Workspace
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Query across multiple uploaded documents at once with document-level
            citations.
          </p>
        </div>
      </div>

      {readyDocs.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border-strong bg-surface p-10 text-center">
          <p className="font-display text-xl font-medium text-ink">
            No ready documents yet
          </p>
          <p className="mt-2 text-sm text-ink-secondary">
            Upload at least one PDF or note on the dashboard to ask questions
            across your library.
          </p>
          <Link
            href="/dashboard"
            className="mt-5 inline-block rounded-md bg-accent px-4 py-2 text-sm font-medium text-ink-inverse hover:bg-accent-hover"
          >
            Go to dashboard
          </Link>
        </div>
      ) : (
        <CrossDocWorkspace
          documents={readyDocs}
          initialConversationId={initialConversationId}
          initialMessages={initialMessages}
        />
      )}
    </div>
  );
}
