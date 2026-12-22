"use client";

import { useState, type FormEvent } from "react";

interface SearchDocOption {
  id: string;
  title: string;
}

interface SearchHit {
  id: string;
  chunkIndex: number;
  pageNumber: number;
  content: string;
  similarity: number;
}

export function VectorSearchTester({
  documents,
}: {
  documents: SearchDocOption[];
}) {
  const [selectedDocId, setSelectedDocId] = useState(documents[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<SearchHit[] | null>(null);

  if (documents.length === 0) return null;

  async function handleSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedDocId || !query.trim()) return;

    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/documents/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentId: selectedDocId,
          query: query.trim(),
          topK: 4,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        results?: SearchHit[];
      };
      if (!res.ok) {
        throw new Error(json.error || "Search failed.");
      }
      setResults(json.results ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section
      aria-label="Vector search inspector"
      className="rounded-lg border border-border-subtle bg-surface p-5 shadow-xs"
    >
      <p className="font-mono text-xs uppercase tracking-widest text-accent">
        Vector Search Inspector
      </p>
      <h2 className="mt-1 font-display text-xl font-medium text-ink">
        Test passage retrieval
      </h2>

      <form
        onSubmit={handleSearch}
        className="mt-4 flex flex-col gap-3 sm:flex-row"
      >
        <select
          aria-label="Select document"
          value={selectedDocId}
          onChange={(e) => setSelectedDocId(e.target.value)}
          className="rounded-md border border-border-strong bg-page px-3 py-2 text-sm text-ink sm:w-56"
        >
          {documents.map((doc) => (
            <option key={doc.id} value={doc.id}>
              {doc.title}
            </option>
          ))}
        </select>

        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ask a test query to inspect matching chunks..."
          required
          className="flex-1 rounded-md border border-border-strong bg-page px-3 py-2 text-sm text-ink placeholder:text-ink-muted"
        />

        <button
          type="submit"
          disabled={loading}
          className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-ink-inverse transition-colors hover:bg-accent-hover disabled:opacity-60"
        >
          {loading ? "Searching..." : "Search chunks"}
        </button>
      </form>

      {error && (
        <p
          role="alert"
          className="mt-3 rounded-md border border-[var(--status-danger)]/40 bg-[var(--status-danger-soft)] px-3 py-2 text-sm text-[var(--status-danger)]"
        >
          {error}
        </p>
      )}

      {results && (
        <div className="mt-4 space-y-2.5">
          {results.length === 0 ? (
            <p className="text-sm text-ink-muted">
              No chunks indexed for this document yet.
            </p>
          ) : (
            results.map((hit) => (
              <div
                key={hit.id}
                className="rounded-md border border-border-subtle bg-subtle/40 p-3"
              >
                <div className="flex items-center justify-between font-mono text-xs text-ink-muted">
                  <span>
                    Chunk #{hit.chunkIndex} · p. {hit.pageNumber}
                  </span>
                  <span className="text-accent">
                    similarity: {hit.similarity.toFixed(3)}
                  </span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-ink">
                  {hit.content}
                </p>
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
}
