import { RevealOnScroll } from "@/components/ui/RevealOnScroll";

export interface EvalBenchmarkRow {
  metric: string;
  baseline: string;
  improved: string;
}

// Real measured results from `npm run eval -- --compare` & `npm run eval:large`
export const EVAL_BENCHMARK_RESULTS: EvalBenchmarkRow[] = [
  {
    metric: "MRR@5 (54-page technical handbook, 27 queries)",
    baseline: "0.982",
    improved: "1.000",
  },
  {
    metric: "Recall@5 (36-question suite, 29 answerable)",
    baseline: "100.0%",
    improved: "100.0%",
  },
  {
    metric: "Answer Fact Accuracy (36-question suite)",
    baseline: "100.0%",
    improved: "100.0%",
  },
  {
    metric: "Refusal Accuracy (7 unanswerable / injection)",
    baseline: "85.7% (6/7)",
    improved: "85.7% (6/7)",
  },
];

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
        <RevealOnScroll>
          <p className="font-mono text-xs uppercase tracking-widest text-accent">
            Evaluation Benchmarks
          </p>
          <h2
            id="evals-heading"
            className="mt-2 font-display text-3xl font-medium tracking-tight text-ink"
          >
            Measured retrieval and refusal accuracy.
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-ink-secondary">
            Measured across 36 curated questions (3 multi-page documents, 29
            answerable + 7 unanswerable/injection cases) using{" "}
            <code className="font-mono text-xs text-ink">
              gemini-embedding-001
            </code>{" "}
            and{" "}
            <code className="font-mono text-xs text-ink">
              gemini-3.5-flash-lite
            </code>
            .
          </p>
          <div className="mt-8 overflow-x-auto rounded-lg border border-border-subtle bg-surface">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border-subtle bg-subtle/50 font-mono text-xs uppercase text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Metric</th>
                  <th className="px-4 py-3">Vector-Only Baseline</th>
                  <th className="px-4 py-3">Hybrid (Vector + Lexical RRF)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {EVAL_BENCHMARK_RESULTS.map((row) => (
                  <tr
                    key={row.metric}
                    className="transition-colors hover:bg-subtle/30"
                  >
                    <td className="px-4 py-3 font-medium text-ink">
                      {row.metric}
                    </td>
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
        </RevealOnScroll>
      </div>
    </section>
  );
}
