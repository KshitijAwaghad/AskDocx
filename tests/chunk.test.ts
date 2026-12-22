import { describe, expect, it } from "vitest";
import { chunkPages, estimateTokenCount } from "@/lib/rag/chunk";

describe("chunkPages", () => {
  it("keeps short pages as single chunks with accurate page numbers", () => {
    const chunks = chunkPages([
      { pageNumber: 1, content: "First page short summary." },
      { pageNumber: 2, content: "Second page short summary." },
    ]);

    expect(chunks).toHaveLength(2);
    expect(chunks[0]).toMatchObject({
      chunkIndex: 0,
      pageNumber: 1,
      content: "First page short summary.",
    });
    expect(chunks[1]).toMatchObject({
      chunkIndex: 1,
      pageNumber: 2,
      content: "Second page short summary.",
    });
  });

  it("splits long pages into overlapping chunks with sequential indices", () => {
    const longText = Array.from(
      { length: 25 },
      (_, i) => `Sentence number ${i + 1} explains an operational detail.`
    ).join(" ");

    const chunks = chunkPages([{ pageNumber: 3, content: longText }], {
      targetChars: 300,
      overlapChars: 60,
    });

    expect(chunks.length).toBeGreaterThan(2);
    expect(chunks.every((c) => c.pageNumber === 3)).toBe(true);
    expect(chunks.map((c) => c.chunkIndex)).toEqual(
      chunks.map((_, idx) => idx)
    );
    expect(chunks[0].tokenCount).toBe(estimateTokenCount(chunks[0].content));
  });
});
