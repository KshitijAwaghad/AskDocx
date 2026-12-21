"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function DeleteDocumentButton({
  documentId,
  title,
}: {
  documentId: string;
  title: string;
}) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    setDeleting(true);
    try {
      const res = await fetch(`/api/documents/${encodeURIComponent(documentId)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <button
      type="button"
      disabled={deleting}
      onClick={handleDelete}
      aria-label={`Delete ${title}`}
      className="rounded-sm border border-border-subtle px-2 py-1 font-mono text-xs text-ink-muted transition-colors hover:border-[var(--status-danger)] hover:text-[var(--status-danger)] disabled:opacity-50"
    >
      {deleting ? "..." : "Delete"}
    </button>
  );
}
