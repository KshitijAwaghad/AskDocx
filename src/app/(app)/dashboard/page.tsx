import Link from "next/link";
import { connection } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { UploadPanel } from "@/components/dashboard/UploadPanel";
import { DeleteDocumentButton } from "@/components/dashboard/DeleteDocumentButton";
import { VectorSearchTester } from "@/components/dashboard/VectorSearchTester";
import { UsageSummaryCard } from "@/components/dashboard/UsageSummaryCard";
import { getUserUsageSummary, type UsageSummaryData } from "@/lib/rate-limit";

interface DocumentRow {
  id: string;
  title: string;
  file_name: string;
  file_type: "pdf" | "txt" | "md";
  file_size_bytes: number;
  status: "pending" | "processing" | "ready" | "failed";
  page_count: number | null;
  chunk_count: number | null;
  error_message: string | null;
  created_at: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default async function DashboardPage() {
  await connection();
  const supabase = await createSupabaseServerClient();

  let documents: DocumentRow[] = [];
  let queryError: string | null = null;
  let usageSummary: UsageSummaryData = {
    totalRequests: 0,
    totalInputTokens: 0,
    totalOutputTokens: 0,
    estimatedCostUsd: 0,
    migrationReady: false,
  };

  if (supabase) {
    const { data, error } = await supabase
      .from("documents")
      .select(
        "id, title, file_name, file_type, file_size_bytes, status, page_count, chunk_count, error_message, created_at"
      )
      .order("created_at", { ascending: false });

    if (error) {
      queryError = error.message;
    } else if (data) {
      documents = data as DocumentRow[];
    }

    usageSummary = await getUserUsageSummary(supabase);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border-subtle pb-6">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-accent">
            Workspace
          </p>
          <h1 className="mt-1 font-display text-3xl font-medium tracking-tight text-ink">
            Your Documents
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Only documents owned by your account are visible here.
          </p>
        </div>

        <span className="rounded-md border border-border-subtle bg-subtle px-3 py-1.5 font-mono text-xs text-ink-muted">
          {documents.length} document{documents.length === 1 ? "" : "s"}
        </span>
      </div>

      <UploadPanel />

      <UsageSummaryCard {...usageSummary} />

      {queryError && (
        <div
          role="alert"
          className="rounded-lg border border-[var(--status-warning)]/40 bg-[var(--status-warning-soft)] p-4 text-sm text-ink"
        >
          <p className="font-medium">Database schema not applied yet</p>
          <p className="mt-1 text-ink-secondary">
            Run{" "}
            <code className="font-mono text-xs">
              supabase/migrations/0001_initial_schema.sql
            </code>{" "}
            and{" "}
            <code className="font-mono text-xs">
              0002_storage_and_pages.sql
            </code>{" "}
            in your Supabase SQL Editor. ({queryError})
          </p>
        </div>
      )}

      {!queryError && documents.length === 0 && (
        <section
          aria-label="Empty document list"
          className="rounded-lg border border-dashed border-border-strong bg-surface p-10 text-center"
        >
          <p className="font-mono text-xs uppercase tracking-wider text-ink-muted">
            No documents yet
          </p>
          <h2 className="mt-2 font-display text-2xl font-medium text-ink">
            Your reading desk is empty
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-secondary">
            Upload a PDF, TXT, or Markdown file above to extract its pages into
            your private workspace.
          </p>
          <div className="mt-6">
            <Link
              href="/"
              className="inline-block rounded-md border border-border-strong bg-page px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Revisit interactive demo
            </Link>
          </div>
        </section>
      )}

      {documents.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-border-subtle bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border-subtle bg-subtle/50 font-mono text-xs uppercase text-ink-muted">
              <tr>
                <th className="px-4 py-3">Document</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Pages</th>
                <th className="px-4 py-3">Chunks</th>
                <th className="px-4 py-3">Size</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {documents.map((doc) => (
                <tr key={doc.id} className="hover:bg-subtle/30">
                  <td className="px-4 py-3">
                    {doc.status === "ready" ? (
                      <Link
                        href={`/docs/${doc.id}`}
                        className="font-medium text-ink underline decoration-border-strong underline-offset-4 transition-colors hover:text-accent"
                      >
                        {doc.title}
                      </Link>
                    ) : (
                      <p className="font-medium text-ink">{doc.title}</p>
                    )}
                    {doc.error_message && (
                      <p className="mt-0.5 text-xs text-[var(--status-danger)]">
                        {doc.error_message}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs uppercase text-ink-secondary">
                    {doc.file_type}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-ink-secondary">
                    {doc.page_count ?? "—"}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-ink-secondary">
                    {doc.chunk_count ?? "—"}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-ink-secondary">
                    {formatBytes(doc.file_size_bytes)}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">
                    <span
                      className={
                        doc.status === "failed"
                          ? "text-[var(--status-danger)]"
                          : doc.status === "ready"
                            ? "text-accent"
                            : "text-ink-muted"
                      }
                    >
                      {doc.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      {doc.status === "ready" && (
                        <Link
                          href={`/docs/${doc.id}`}
                          className="rounded-sm border border-accent/40 bg-accent-soft px-2 py-1 font-mono text-xs text-accent transition-colors hover:bg-accent hover:text-ink-inverse"
                        >
                          Ask
                        </Link>
                      )}
                      <DeleteDocumentButton documentId={doc.id} title={doc.title} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <VectorSearchTester
        documents={documents
          .filter((d) => d.status === "ready")
          .map((d) => ({ id: d.id, title: d.title }))}
      />
    </div>
  );
}
