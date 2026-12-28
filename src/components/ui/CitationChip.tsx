"use client";

import { useState } from "react";
import {
  autoUpdate,
  flip,
  FloatingPortal,
  offset,
  shift,
  useDismiss,
  useFloating,
  useFocus,
  useHover,
  useInteractions,
  useRole,
} from "@floating-ui/react";

interface CitationChipProps {
  label: string;
  pageNumber: number;
  similarity?: number | null;
  quote: string;
  active?: boolean;
  onClick?: () => void;
  onButtonMount?: (el: HTMLButtonElement | null) => void;
}

export function CitationChip({
  label,
  pageNumber,
  similarity,
  quote,
  active = false,
  onClick,
  onButtonMount,
}: CitationChipProps) {
  const [open, setOpen] = useState(false);
  const [referenceEl, setReferenceEl] = useState<HTMLButtonElement | null>(
    null
  );
  const [floatingEl, setFloatingEl] = useState<HTMLDivElement | null>(null);

  const { floatingStyles, context } = useFloating({
    open,
    onOpenChange: setOpen,
    placement: "top",
    elements: {
      reference: referenceEl,
      floating: floatingEl,
    },
    whileElementsMounted: autoUpdate,
    middleware: [offset(8), flip(), shift({ padding: 12 })],
  });

  const hover = useHover(context, { delay: { open: 120, close: 80 } });
  const focus = useFocus(context);
  const dismiss = useDismiss(context);
  const role = useRole(context, { role: "tooltip" });

  const { getReferenceProps, getFloatingProps } = useInteractions([
    hover,
    focus,
    dismiss,
    role,
  ]);

  return (
    <>
      <button
        ref={(node) => {
          setReferenceEl(node);
          onButtonMount?.(node);
        }}
        type="button"
        onClick={onClick}
        className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 font-mono text-[11px] font-medium transition-colors ${
          active
            ? "border-accent bg-accent text-ink-inverse"
            : "border-accent/40 bg-accent-soft text-accent hover:bg-accent hover:text-ink-inverse"
        }`}
        {...getReferenceProps()}
      >
        <span>{label}</span>
        {similarity !== undefined && similarity !== null && (
          <span className="opacity-75">· {similarity.toFixed(2)}</span>
        )}
      </button>

      {open && (
        <FloatingPortal>
          <div
            ref={setFloatingEl}
            style={floatingStyles}
            className="z-50 w-72 rounded-md border border-border-strong bg-elevated p-3 shadow-md"
            {...getFloatingProps()}
          >
            <div className="flex items-center justify-between border-b border-border-subtle pb-1.5 font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              <span>Evidence · Page {pageNumber}</span>
              {similarity !== undefined && similarity !== null && (
                <span className="text-accent">
                  sim {similarity.toFixed(3)}
                </span>
              )}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ink">{quote}</p>
            <p className="mt-2 font-mono text-[10px] text-ink-muted">
              Click badge to highlight source passage
            </p>
          </div>
        </FloatingPortal>
      )}
    </>
  );
}
