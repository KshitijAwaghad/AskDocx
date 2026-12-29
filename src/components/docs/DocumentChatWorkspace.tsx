"use client";

import { useRef, useState, type FormEvent } from "react";
import type { CitationItem } from "@/lib/rag/prompt";
import { CitationChip } from "@/components/ui/CitationChip";
import { CitedMarkdown } from "@/components/docs/CitedMarkdown";

export interface DocumentChunkView {
  id: string;
  chunkIndex: number;
  pageNumber: number;
  content: string;
}

export interface ChatMessageView {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations: CitationItem[];
  refused: boolean;
}

interface DocumentChatWorkspaceProps {
  documentId: string;
  documentTitle: string;
  chunks: DocumentChunkView[];
  pdfSignedUrl?: string | null;
  initialConversationId: string | null;
  initialMessages: ChatMessageView[];
}

export function DocumentChatWorkspace({
  documentId,
  documentTitle,
  chunks,
  pdfSignedUrl = null,
  initialConversationId,
  initialMessages,
}: DocumentChatWorkspaceProps) {
  const [conversationId, setConversationId] = useState<string | null>(
    initialConversationId
  );
  const [messages, setMessages] = useState<ChatMessageView[]>(initialMessages);
  const [question, setQuestion] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [highlightedChunkId, setHighlightedChunkId] = useState<string | null>(
    null
  );
  const [viewMode, setViewMode] = useState<"passages" | "pdf">("passages");
  const [activePdfPage, setActivePdfPage] = useState<number>(1);

  const chunkRefs = useRef<Record<string, HTMLElement | null>>({});

  function jumpToChunk(chunkId: string) {
    setHighlightedChunkId(chunkId);
    const matched = chunks.find((c) => c.id === chunkId);
    if (matched) {
      setActivePdfPage(matched.pageNumber);
    }
    const el = chunkRefs.current[chunkId];
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || streaming) return;

    setError(null);
    setQuestion("");
    setStreaming(true);

    const userMsgId = `user-${Date.now()}`;
    const assistantMsgId = `assistant-${Date.now()}`;

    setMessages((prev) => [
      ...prev,
      {
        id: userMsgId,
        role: "user",
        content: trimmed,
        citations: [],
        refused: false,
      },
      {
        id: assistantMsgId,
        role: "assistant",
        content: "",
        citations: [],
        refused: false,
      },
    ]);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentId,
          question: trimmed,
          conversationId: conversationId ?? undefined,
        }),
      });

      if (!response.ok || !response.body) {
        const errJson = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(errJson.error || "Chat request failed.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line) as
            | {
                type: "meta";
                conversationId: string;
                citations: CitationItem[];
                refused: boolean;
              }
            | { type: "delta"; text: string }
            | { type: "refused"; refused: boolean }
            | { type: "done" }
            | { type: "error"; error: string };

          if (event.type === "meta") {
            setConversationId(event.conversationId);
            if (event.citations.length > 0) {
              setHighlightedChunkId(event.citations[0].chunkId);
            }
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      citations: event.citations,
                      refused: event.refused,
                    }
                  : m
              )
            );
          } else if (event.type === "delta") {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? { ...m, content: m.content + event.text }
                  : m
              )
            );
          } else if (event.type === "refused") {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? { ...m, refused: event.refused, citations: [] }
                  : m
              )
            );
          } else if (event.type === "error") {
            throw new Error(event.error);
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to stream answer.");
      setMessages((prev) => prev.filter((m) => m.id !== assistantMsgId));
    } finally {
      setStreaming(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Pane: Indexed Passages or Signed PDF Viewer */}
      <section
        aria-label="Document source"
        className="rounded-lg border border-border-subtle bg-surface p-5 shadow-xs lg:col-span-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
              Indexed Source
            </p>
            <h2 className="font-display text-xl font-medium text-ink">
              {documentTitle}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            {pdfSignedUrl && (
              <div
                role="tablist"
                aria-label="Source view mode"
                className="inline-flex rounded-md border border-border-subtle bg-subtle/50 p-0.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === "passages"}
                  onClick={() => setViewMode("passages")}
                  className={`rounded-sm px-2.5 py-1 font-mono text-[11px] transition-colors ${
                    viewMode === "passages"
                      ? "bg-surface font-medium text-ink shadow-xs"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  Passages
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === "pdf"}
                  onClick={() => setViewMode("pdf")}
                  className={`rounded-sm px-2.5 py-1 font-mono text-[11px] transition-colors ${
                    viewMode === "pdf"
                      ? "bg-surface font-medium text-ink shadow-xs"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  PDF (p. {activePdfPage})
                </button>
              </div>
            )}

            <span className="font-mono text-xs text-ink-muted">
              {chunks.length} passage{chunks.length === 1 ? "" : "s"}
            </span>
          </div>
        </div>

        {viewMode === "pdf" && pdfSignedUrl ? (
          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between font-mono text-xs text-ink-muted">
              <span>Showing page {activePdfPage}</span>
              <a
                href={`${pdfSignedUrl}#page=${activePdfPage}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent hover:underline"
              >
                Open PDF in new tab ↗
              </a>
            </div>
            <iframe
              key={activePdfPage}
              src={`${pdfSignedUrl}#page=${activePdfPage}`}
              title={`${documentTitle} PDF — Page ${activePdfPage}`}
              className="h-[62vh] w-full rounded-md border border-border-subtle bg-white"
            />
          </div>
        ) : (
          <div className="mt-4 max-h-[65vh] space-y-3 overflow-y-auto pr-1">
            {chunks.map((chunk) => {
              const isHighlighted = highlightedChunkId === chunk.id;
              return (
                <article
                  key={chunk.id}
                  ref={(el) => {
                    chunkRefs.current[chunk.id] = el;
                  }}
                  className={`rounded-md border-l-2 px-3.5 py-2.5 transition-colors ${
                    isHighlighted
                      ? "border-l-[var(--accent-highlight-border)] bg-highlight"
                      : "border-l-transparent bg-subtle/40"
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[11px] text-ink-muted">
                    <span>Passage #{chunk.chunkIndex + 1}</span>
                    <span>p. {chunk.pageNumber}</span>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-ink">
                    {chunk.content}
                  </p>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Right Pane: Streaming Cited Chat */}
      <section
        aria-label="Document Q&A"
        className="flex flex-col justify-between rounded-lg border border-border-subtle bg-surface p-5 shadow-xs lg:col-span-6"
      >
        <div>
          <div className="flex items-center justify-between border-b border-border-subtle pb-3">
            <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
              Grounded Q&amp;A
            </p>
            <span className="font-mono text-[11px] text-accent">
              Gemini 3.5 Flash Lite
            </span>
          </div>

          <div
            aria-live="polite"
            className="mt-4 max-h-[52vh] space-y-4 overflow-y-auto pr-1"
          >
            {messages.length === 0 && (
              <p className="rounded-md border border-dashed border-border-strong bg-subtle/30 p-4 text-sm text-ink-secondary">
                Ask a question about <strong>{documentTitle}</strong>. Every
                claim will cite its source passage, or AskDocx will refuse if
                the document lacks evidence.
              </p>
            )}

            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`animate-fade-up rounded-md border p-3.5 text-sm ${
                  msg.role === "user"
                    ? "border-border-subtle bg-page"
                    : msg.refused
                      ? "border-[var(--status-danger)]/40 bg-[var(--status-danger-soft)]/50"
                      : "border-border-subtle bg-subtle/40"
                }`}
              >
                <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                  {msg.role === "user"
                    ? "You"
                    : msg.refused
                      ? "Refusal · Weak Evidence"
                      : "AskDocx"}
                </p>
                {msg.role === "assistant" && msg.content ? (
                  <CitedMarkdown
                    content={msg.content}
                    citations={msg.citations}
                    highlightedChunkId={highlightedChunkId}
                    onJumpToChunk={jumpToChunk}
                  />
                ) : (
                  <p className="mt-1.5 whitespace-pre-wrap leading-relaxed text-ink">
                    {msg.content || (streaming ? "Thinking..." : "")}
                  </p>
                )}

                {msg.citations.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5 border-t border-border-subtle pt-2.5">
                    {msg.citations.map((cit) => (
                      <CitationChip
                        key={cit.chunkId}
                        label={`p. ${cit.pageNumber} · #${cit.chunkIndex + 1}`}
                        pageNumber={cit.pageNumber}
                        similarity={cit.similarity}
                        quote={cit.quote}
                        active={highlightedChunkId === cit.chunkId}
                        onClick={() => jumpToChunk(cit.chunkId)}
                      />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 border-t border-border-subtle pt-4">
          {error && (
            <p
              role="alert"
              className="mb-3 rounded-md border border-[var(--status-danger)]/40 bg-[var(--status-danger-soft)] px-3 py-2 text-xs text-[var(--status-danger)]"
            >
              {error}
            </p>
          )}

          <form onSubmit={handleSubmit} className="flex gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask a question about this document..."
              disabled={streaming}
              required
              className="flex-1 rounded-md border border-border-strong bg-page px-3 py-2 text-sm text-ink placeholder:text-ink-muted"
            />
            <button
              type="submit"
              disabled={streaming}
              className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-ink-inverse transition-colors hover:bg-accent-hover disabled:opacity-60"
            >
              {streaming ? "Streaming..." : "Ask"}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
