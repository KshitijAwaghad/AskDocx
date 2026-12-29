import { describe, expect, it } from "vitest";
import {
  findCitationForPage,
  injectCitationLinks,
} from "@/lib/rag/inline-citations";
import type { CitationItem } from "@/lib/rag/prompt";

const sampleCitations: CitationItem[] = [
  {
    chunkId: "c1",
    chunkIndex: 0,
    pageNumber: 2,
    quote: "Columbus hub turnaround dropped to 34 minutes.",
    similarity: 0.84,
  },
  {
    chunkId: "c2",
    chunkIndex: 1,
    pageNumber: 3,
    quote: "SLA credits totaled $12,500 in Q4.",
    similarity: 0.91,
  },
];

describe("inline citation parsing", () => {
  it("converts [p. X] markers into citation links when page exists", () => {
    const output = injectCitationLinks(
      "Turnaround improved [p. 2] and SLA credits fell [p. 3].",
      sampleCitations
    );
    expect(output).toContain("[p. 2](#cite-page-2)");
    expect(output).toContain("[p. 3](#cite-page-3)");
  });

  it("handles multi-page markers like [p. 2, p. 3] and leaves unknown pages unlinked", () => {
    const output = injectCitationLinks(
      "See [p. 2, p. 3] and [p. 99].",
      sampleCitations
    );
    expect(output).toContain("[p. 2](#cite-page-2) [p. 3](#cite-page-3)");
    expect(output).toContain("[p. 99]");
    expect(output).not.toContain("#cite-page-99");
  });

  it("picks the highest-similarity citation for a given page", () => {
    const dupes: CitationItem[] = [
      ...sampleCitations,
      {
        chunkId: "c3",
        chunkIndex: 4,
        pageNumber: 3,
        quote: "Lower match on page 3.",
        similarity: 0.62,
      },
    ];
    expect(findCitationForPage(dupes, 3)?.chunkId).toBe("c2");
  });
});
