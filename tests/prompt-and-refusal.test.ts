import { describe, expect, it } from "vitest";
import {
  buildCitations,
  buildGroundedUserPrompt,
  GROUNDED_SYSTEM_PROMPT,
  hasSufficientEvidence,
  MIN_EVIDENCE_SIMILARITY,
} from "@/lib/rag/prompt";
import type { RetrievedChunk } from "@/lib/rag/retrieve";

const sampleChunk = (similarity: number): RetrievedChunk => ({
  id: "chunk-1",
  documentId: "doc-1",
  chunkIndex: 2,
  pageNumber: 3,
  content: "SLA credits totaled $12,500 in Q4.",
  similarity,
});

describe("grounded prompt & refusal threshold", () => {
  it("refuses when no chunks exist or top similarity is below threshold", () => {
    expect(hasSufficientEvidence([])).toBe(false);
    expect(hasSufficientEvidence([sampleChunk(MIN_EVIDENCE_SIMILARITY - 0.1)])).toBe(
      false
    );
    expect(hasSufficientEvidence([sampleChunk(MIN_EVIDENCE_SIMILARITY + 0.1)])).toBe(
      true
    );
  });

  it("wraps document chunks as untrusted data in XML delimiters", () => {
    expect(GROUNDED_SYSTEM_PROMPT).toContain("UNTRUSTED DATA");
    const prompt = buildGroundedUserPrompt("What were SLA credits?", [
      sampleChunk(0.88),
    ]);
    expect(prompt).toContain('<document_passage chunk_index="2" page="3"');
    expect(prompt).toContain("SLA credits totaled $12,500 in Q4.");
    expect(prompt).toContain("User question: What were SLA credits?");
  });

  it("formats citation items with rounded similarity", () => {
    const citations = buildCitations([sampleChunk(0.87654)]);
    expect(citations[0]).toMatchObject({
      chunkId: "chunk-1",
      chunkIndex: 2,
      pageNumber: 3,
      similarity: 0.877,
    });
  });
});
