import { describe, expect, it } from "vitest";
import { computeLexicalScore, rankHybridRRF } from "@/lib/rag/hybrid";

describe("hybrid retrieval (RRF)", () => {
  it("boosts chunks containing exact technical identifiers", () => {
    const scoreExact = computeLexicalScore(
      "What does ERR_POOL_EXHAUSTED_503 mean?",
      "When pods log ERR_POOL_EXHAUSTED_503, inspect pg_stat_activity."
    );
    const scoreProse = computeLexicalScore(
      "What does ERR_POOL_EXHAUSTED_503 mean?",
      "Database pods sometimes experience connection pool issues."
    );

    expect(scoreExact).toBeGreaterThan(scoreProse);
  });

  it("promotes a chunk ranked lower by vector search when lexical match is strong", () => {
    const chunks = [
      {
        id: "c1",
        content: "General Redis caching overview and cluster topology.",
        similarity: 0.78,
      },
      {
        id: "c2",
        content: "Set PER_BETA=1.2 in the gateway environment config.",
        similarity: 0.72,
      },
    ];

    const ranked = rankHybridRRF(chunks, "Where is PER_BETA=1.2 configured?", 2);
    expect(ranked[0].id).toBe("c2");
  });
});
