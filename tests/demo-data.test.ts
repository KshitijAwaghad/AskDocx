import { describe, expect, it } from "vitest";
import { DEMO_DOCUMENT, DEMO_QUESTIONS } from "@/lib/demo-data";
import { EVAL_BENCHMARK_RESULTS } from "@/components/landing/EvalResultsSection";

describe("landing demo data", () => {
  it("maps every answerable question to an existing passage", () => {
    const passageIds = new Set(DEMO_DOCUMENT.passages.map((p) => p.id));
    const answerable = DEMO_QUESTIONS.filter((q) => !q.refused);

    expect(answerable.length).toBeGreaterThanOrEqual(2);
    for (const q of answerable) {
      expect(q.citedPassageId).not.toBeNull();
      expect(passageIds.has(q.citedPassageId!)).toBe(true);
      expect(q.page).not.toBeNull();
    }
  });

  it("includes at least one unanswerable question that refuses", () => {
    const unanswerable = DEMO_QUESTIONS.filter((q) => q.refused);
    expect(unanswerable.length).toBeGreaterThanOrEqual(1);
    for (const q of unanswerable) {
      expect(q.citedPassageId).toBeNull();
      expect(q.page).toBeNull();
    }
  });

  it("keeps evaluation results hidden until real benchmarks exist", () => {
    expect(EVAL_BENCHMARK_RESULTS).toHaveLength(0);
  });
});
