"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  autoUpdate,
  flip,
  FloatingFocusManager,
  FloatingPortal,
  offset,
  shift,
  useClick,
  useDismiss,
  useFloating,
  useInteractions,
  useRole,
} from "@floating-ui/react";

export function DeleteDocumentButton({
  documentId,
  title,
}: {
  documentId: string;
  title: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [referenceEl, setReferenceEl] = useState<HTMLButtonElement | null>(
    null
  );
  const [floatingEl, setFloatingEl] = useState<HTMLDivElement | null>(null);

  const { floatingStyles, context } = useFloating({
    open,
    onOpenChange: setOpen,
    placement: "bottom-end",
    elements: {
      reference: referenceEl,
      floating: floatingEl,
    },
    whileElementsMounted: autoUpdate,
    middleware: [offset(8), flip(), shift({ padding: 12 })],
  });

  const click = useClick(context);
  const dismiss = useDismiss(context);
  const role = useRole(context, { role: "dialog" });

  const { getReferenceProps, getFloatingProps } = useInteractions([
    click,
    dismiss,
    role,
  ]);

  async function handleConfirmDelete() {
    setDeleting(true);
    try {
      const res = await fetch(
        `/api/documents/${encodeURIComponent(documentId)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        setOpen(false);
        router.refresh();
      }
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <button
        ref={setReferenceEl}
        type="button"
        disabled={deleting}
        aria-label={`Delete ${title}`}
        className="rounded-sm border border-border-subtle px-2 py-1 font-mono text-xs text-ink-muted transition-colors hover:border-[var(--status-danger)] hover:text-[var(--status-danger)] disabled:opacity-50"
        {...getReferenceProps()}
      >
        {deleting ? "..." : "Delete"}
      </button>

      {open && (
        <FloatingPortal>
          <FloatingFocusManager context={context} modal={false}>
            <div
              ref={setFloatingEl}
              style={floatingStyles}
              className="z-50 w-64 rounded-md border border-border-strong bg-elevated p-3.5 shadow-md"
              {...getFloatingProps()}
            >
              <p className="text-sm font-medium text-ink">
                Delete &ldquo;{title}&rdquo;?
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                Removes the stored file, extracted pages, and vector chunks.
              </p>
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setOpen(false)}
                  className="rounded-sm border border-border-subtle bg-page px-2.5 py-1 text-xs font-medium text-ink-secondary hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleConfirmDelete}
                  className="rounded-sm bg-[var(--status-danger)] px-2.5 py-1 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
                >
                  {deleting ? "Deleting..." : "Confirm"}
                </button>
              </div>
            </div>
          </FloatingFocusManager>
        </FloatingPortal>
      )}
    </>
  );
}
