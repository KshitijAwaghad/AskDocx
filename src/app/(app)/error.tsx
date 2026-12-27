"use client";

import Link from "next/link";

export default function AppErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-lg rounded-lg border border-[var(--status-danger)]/40 bg-surface p-8 text-center shadow-sm">
      <p className="font-mono text-xs uppercase tracking-widest text-[var(--status-danger)]">
        Something went wrong
      </p>
      <h1 className="mt-2 font-display text-2xl font-medium text-ink">
        Unable to load workspace
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
        {error.message || "An unexpected error occurred while loading your data."}
      </p>
      <div className="mt-6 flex justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-ink-inverse transition-colors hover:bg-accent-hover"
        >
          Try again
        </button>
        <Link
          href="/dashboard"
          className="rounded-md border border-border-strong bg-page px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent"
        >
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
