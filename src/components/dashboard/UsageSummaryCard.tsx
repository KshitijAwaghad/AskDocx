export interface UsageSummaryProps {
  totalRequests: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  estimatedCostUsd: number;
  migrationReady: boolean;
}

export function UsageSummaryCard({
  totalRequests,
  totalInputTokens,
  totalOutputTokens,
  estimatedCostUsd,
  migrationReady,
}: UsageSummaryProps) {
  if (!migrationReady) {
    return null;
  }

  return (
    <section
      aria-label="Token usage and estimated cost"
      className="grid grid-cols-2 gap-4 rounded-lg border border-border-subtle bg-surface p-5 shadow-xs sm:grid-cols-4"
    >
      <div>
        <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
          Requests (30d)
        </p>
        <p className="mt-1 font-display text-2xl font-medium text-ink">
          {totalRequests.toLocaleString()}
        </p>
      </div>

      <div>
        <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
          Input Tokens
        </p>
        <p className="mt-1 font-display text-2xl font-medium text-ink">
          {totalInputTokens.toLocaleString()}
        </p>
      </div>

      <div>
        <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
          Output Tokens
        </p>
        <p className="mt-1 font-display text-2xl font-medium text-ink">
          {totalOutputTokens.toLocaleString()}
        </p>
      </div>

      <div>
        <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
          Est. Value (Free Tier)
        </p>
        <p className="mt-1 font-display text-2xl font-medium text-accent">
          ${estimatedCostUsd.toFixed(4)}
        </p>
      </div>
    </section>
  );
}
