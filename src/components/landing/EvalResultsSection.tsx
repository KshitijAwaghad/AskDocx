export interface EvalBenchmarkRow {
  metric: string;
  baseline: string;
  improved: string;
}

// Populated in Milestones 7 and 8 once real evaluation runs are recorded.
export const EVAL_BENCHMARK_RESULTS: EvalBenchmarkRow[] = [];

export function EvalResultsSection() {
  if (EVAL_BENCHMARK_RESULTS.length === 0) {
    return null;
  }

  return (
    <section
      id="evaluations"
      aria-labelledby="evals-heading"
      className="border-t border-border-subtle py-20"
    >
      <div className="mx-auto max-w-6xl px-6">
        <p className="font-mono text-xs uppercase tracking-widest text-accent">
          Evaluation Benchmarks
        </p>
        <h2
          id="evals-heading"
          className="mt-2 font-display text-3xl font-medium tracking-tight text-ink"
        >
          Measured retrieval and refusal accuracy.
        </h2>
        <div className="mt-8 overflow-x-auto rounded-lg border border-border-subtle bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border-subtle bg-subtle/50 font-mono text-xs uppercase text-ink-muted">
              <tr>
                <th className="px-4 py-3">Metric</th>
                <th className="px-4 py-3">Baseline</th>
                <th className="px-4 py-3">After Hybrid Retrieval</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {EVAL_BENCHMARK_RESULTS.map((row) => (
                <tr key={row.metric}>
                  <td className="px-4 py-3 font-medium text-ink">{row.metric}</td>
                  <td className="px-4 py-3 font-mono text-ink-secondary">
                    {row.baseline}
                  </td>
                  <td className="px-4 py-3 font-mono text-accent">
                    {row.improved}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
