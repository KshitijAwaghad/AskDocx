"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import type { CitationItem } from "@/lib/rag/prompt";
import { CitationChip } from "@/components/ui/CitationChip";
import { CitedMarkdown } from "@/components/docs/CitedMarkdown";

export interface WorkspaceDocOption {
  id: string;
  title: string;
  pageCount: number | null;
  chunkCount: number | null;
}

export interface WorkspaceMessageView {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations: CitationItem[];
  refused: boolean;
}

interface CrossDocWorkspaceProps {
  documents: WorkspaceDocOption[];
  initialConversationId: string | null;
  initialMessages: WorkspaceMessageView[];
}

export function CrossDocWorkspace({
  documents,
  initialConversationId,
  initialMessages,
}: CrossDocWorkspaceProps) {
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>(
    documents.map((d) => d.id)
  );
  const [conversationId, setConversationId] = useState<string | null>(
    initialConversationId
  );
  const [messages, setMessages] =
    useState<WorkspaceMessageView[]>(initialMessages);
  const [question, setQuestion] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [highlightedChunkId, setHighlightedChunkId] = useState<string | null>(
    null
  );

  function toggleDoc(id: string) {
    setSelectedDocIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  const latestCitedMsg = [...messages]
    .reverse()
    .find((m) => m.role === "assistant" && m.citations.length > 0);
  const evidencePassages = latestCitedMsg?.citations ?? [];

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || streaming || selectedDocIds.length === 0) return;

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
          scope: "all",
          documentIds: selectedDocIds,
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
      {/* Left Pane: Document Scope & Retrieved Evidence */}
      <section
        aria-label="Document scope and evidence"
        className="space-y-6 rounded-lg border border-border-subtle bg-surface p-5 shadow-xs lg:col-span-5"
      >
        <div>
          <div className="flex items-center justify-between border-b border-border-subtle pb-2.5">
            <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
              Search Scope ({selectedDocIds.length}/{documents.length})
            </p>
            <button
              type="button"
              onClick={() =>
                setSelectedDocIds(
                  selectedDocIds.length === documents.length
                    ? []
                    : documents.map((d) => d.id)
                )
              }
              className="font-mono text-[11px] text-accent hover:underline"
            >
              {selectedDocIds.length === documents.length
                ? "Clear all"
                : "Select all"}
            </button>
          </div>

          <div className="mt-3 max-h-48 space-y-2 overflow-y-auto pr-1">
            {documents.map((doc) => {
              const checked = selectedDocIds.includes(doc.id);
              return (
                <label
                  key={doc.id}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-md border border-border-subtle bg-page px-3 py-2 text-sm hover:border-border-strong"
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleDoc(doc.id)}
                      className="accent-[var(--accent-primary)]"
                    />
                    <span className="truncate font-medium text-ink">
                      {doc.title}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-[11px] text-ink-muted">
                    {doc.pageCount ?? 0}p
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="border-t border-border-subtle pt-4">
          <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
            Retrieved Evidence
          </p>
          <div className="mt-3 max-h-[38vh] space-y-2.5 overflow-y-auto pr-1">
            {evidencePassages.length === 0 ? (
              <p className="text-xs leading-relaxed text-ink-muted">
                Ask a question on the right to inspect matching passages across
                your selected documents.
              </p>
            ) : (
              evidencePassages.map((cit) => {
                const isHighlighted = highlightedChunkId === cit.chunkId;
                return (
                  <article
                    key={cit.chunkId}
                    className={`rounded-md border-l-2 p-3 transition-colors ${
                      isHighlighted
                        ? "border-l-[var(--accent-highlight-border)] bg-highlight"
                        : "border-l-transparent bg-subtle/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-ink-muted">
                      <span className="truncate font-medium text-ink">
                        {cit.documentTitle ?? "Document"} · p. {cit.pageNumber}
                      </span>
                      {cit.documentId && (
                        <Link
                          href={`/docs/${cit.documentId}`}
                          className="shrink-0 text-accent hover:underline"
                        >
                          Open ↗
                        </Link>
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-ink">
                      {cit.quote}
                    </p>
                  </article>
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* Right Pane: Cross-Document Streaming Chat */}
      <section
        aria-label="Cross-document Q&A"
        className="flex flex-col justify-between rounded-lg border border-border-subtle bg-surface p-5 shadow-xs lg:col-span-7"
      >
        <div>
          <div className="flex items-center justify-between border-b border-border-subtle pb-3">
            <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
              Cross-Document Q&amp;A
            </p>
            <span className="font-mono text-[11px] text-accent">
              Hybrid RRF · Gemini 3.5 Flash Lite
            </span>
          </div>

          <div
            aria-live="polite"
            className="mt-4 max-h-[54vh] space-y-4 overflow-y-auto pr-1"
          >
            {messages.length === 0 && (
              <p className="rounded-md border border-dashed border-border-strong bg-subtle/30 p-4 text-sm text-ink-secondary">
                Ask a question across all {documents.length} ready document
                {documents.length === 1 ? "" : "s"}. AskDocx will cite the exact
                document and page number, or refuse if evidence is weak.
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
                    onJumpToChunk={(id) => setHighlightedChunkId(id)}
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
                        label={`${
                          cit.documentTitle
                            ? `${cit.documentTitle.slice(0, 18)} · `
                            : ""
                        }p. ${cit.pageNumber}`}
                        pageNumber={cit.pageNumber}
                        similarity={cit.similarity}
                        quote={cit.quote}
                        active={highlightedChunkId === cit.chunkId}
                        onClick={() => setHighlightedChunkId(cit.chunkId)}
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
              placeholder={
                selectedDocIds.length === 0
                  ? "Select at least one document on the left..."
                  : "Ask a question across your selected documents..."
              }
              disabled={streaming || selectedDocIds.length === 0}
              required
              className="flex-1 rounded-md border border-border-strong bg-page px-3 py-2 text-sm text-ink placeholder:text-ink-muted"
            />
            <button
              type="submit"
              disabled={streaming || selectedDocIds.length === 0}
              className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-ink-inverse transition-colors hover:bg-accent-hover disabled:opacity-60"
            >
              {streaming ? "Streaming..." : "Ask all"}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
