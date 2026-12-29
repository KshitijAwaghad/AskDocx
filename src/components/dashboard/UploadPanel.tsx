"use client";

import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  MAX_FILE_SIZE_BYTES,
  validateUploadRequest,
} from "@/lib/uploads/validation";

type UploadStage = "idle" | "signing" | "uploading" | "extracting";

const STAGE_LABEL: Record<UploadStage, string> = {
  idle: "",
  signing: "1/3 · Requesting signed upload URL...",
  uploading: "2/3 · Uploading directly to private storage...",
  extracting: "3/3 · Extracting text and page metadata...",
};

export function UploadPanel() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [stage, setStage] = useState<UploadStage>("idle");
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleFile(file: File) {
    setError(null);
    setSuccess(null);

    const check = validateUploadRequest({
      fileName: file.name,
      mimeType: file.type,
      fileSizeBytes: file.size,
    });

    if (!check.ok) {
      setError(check.error);
      return;
    }

    try {
      setStage("signing");
      const signRes = await fetch("/api/uploads/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type,
          fileSizeBytes: file.size,
        }),
      });

      const signJson = (await signRes.json()) as {
        error?: string;
        documentId?: string;
        storagePath?: string;
        token?: string;
      };

      if (!signRes.ok || !signJson.documentId || !signJson.storagePath || !signJson.token) {
        throw new Error(signJson.error || "Could not obtain signed upload URL.");
      }

      setStage("uploading");
      const supabase = createSupabaseBrowserClient();
      const { error: uploadError } = await supabase.storage
        .from("documents")
        .uploadToSignedUrl(signJson.storagePath, signJson.token, file, {
          contentType: file.type || "text/plain",
        });

      if (uploadError) {
        throw new Error(`Storage upload failed: ${uploadError.message}`);
      }

      setStage("extracting");
      const extractRes = await fetch("/api/documents/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId: signJson.documentId }),
      });

      const extractJson = (await extractRes.json()) as {
        error?: string;
        status?: string;
      };

      if (!extractRes.ok) {
        throw new Error(extractJson.error || "Failed to start processing.");
      }

      // Poll background job status until ready or failed (max ~60s).
      let finalPages = 1;
      let finalChunks = 0;
      for (let attempt = 0; attempt < 50; attempt += 1) {
        await new Promise((r) => setTimeout(r, 1200));
        const statusRes = await fetch(
          `/api/documents/${encodeURIComponent(signJson.documentId)}`
        );
        if (!statusRes.ok) continue;

        const statusJson = (await statusRes.json()) as {
          status: string;
          pageCount?: number | null;
          chunkCount?: number | null;
          errorMessage?: string | null;
        };

        if (statusJson.status === "ready") {
          finalPages = statusJson.pageCount ?? 1;
          finalChunks = statusJson.chunkCount ?? 0;
          break;
        }

        if (statusJson.status === "failed") {
          throw new Error(
            statusJson.errorMessage || "Background document processing failed."
          );
        }
      }

      setSuccess(
        `Indexed "${check.safeFileName}" (${finalPages} page${
          finalPages === 1 ? "" : "s"
        }, ${finalChunks} chunk${finalChunks === 1 ? "" : "s"}).`
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
      router.refresh();
    } finally {
      setStage("idle");
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  }

  function onInputChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) void handleFile(file);
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  }

  const busy = stage !== "idle";

  return (
    <section
      aria-label="Upload document"
      className="rounded-lg border border-border-subtle bg-surface p-5 shadow-xs"
    >
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!busy) setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={onDrop}
        className={`flex flex-col items-center justify-between gap-4 rounded-md border border-dashed p-6 text-center transition-colors sm:flex-row sm:text-left ${
          dragActive
            ? "border-accent bg-accent-soft/40"
            : "border-border-strong bg-subtle/30"
        }`}
      >
        <div>
          <p className="font-display text-lg font-medium text-ink">
            Upload a PDF or Markdown note
          </p>
          <p className="mt-1 font-mono text-xs text-ink-muted">
            Allowed: .pdf, .txt, .md · Max{" "}
            {Math.round(MAX_FILE_SIZE_BYTES / (1024 * 1024))} MB · Direct
            signed-URL transfer
          </p>
        </div>

        <div>
          <input
            ref={inputRef}
            id="document-upload-input"
            type="file"
            accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
            disabled={busy}
            onChange={onInputChange}
            className="sr-only"
          />
          <label
            htmlFor="document-upload-input"
            className={`inline-block cursor-pointer rounded-md bg-accent px-4 py-2 text-sm font-medium text-ink-inverse shadow-xs transition-colors hover:bg-accent-hover ${
              busy ? "pointer-events-none opacity-60" : ""
            }`}
          >
            {busy ? "Processing..." : "Choose file"}
          </label>
        </div>
      </div>

      {busy && (
        <div className="mt-3 space-y-1.5" role="status">
          <p className="font-mono text-xs text-accent">{STAGE_LABEL[stage]}</p>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
            <div
              style={{
                width:
                  stage === "signing"
                    ? "30%"
                    : stage === "uploading"
                      ? "62%"
                      : "92%",
              }}
              className="h-full rounded-full bg-accent transition-all duration-500 ease-out"
            />
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-3 rounded-md border border-[var(--status-danger)]/40 bg-[var(--status-danger-soft)] px-3 py-2 text-sm text-[var(--status-danger)]"
        >
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="mt-3 rounded-md border border-accent/40 bg-accent-soft px-3 py-2 text-sm text-ink"
        >
          {success}
        </div>
      )}
    </section>
  );
}
