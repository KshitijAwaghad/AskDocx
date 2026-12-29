import type { CitationItem } from "@/lib/rag/prompt";

export const CITE_HREF_PREFIX = "#cite-page-";

/**
 * Converts inline `[p. X]` or `[p. X, p. Y]` markers into `#cite-page-X`
 * markdown links when the page exists in `citations`.
 */
export function injectCitationLinks(
  markdown: string,
  citations: CitationItem[]
): string {
  if (!markdown || citations.length === 0) return markdown;

  const availablePages = new Set(citations.map((c) => c.pageNumber));

  return markdown.replace(
    /\[((?:p\.\s*\d+(?:\s*,\s*p\.\s*\d+)*))\](?!\()/gi,
    (fullMatch, inner: string) => {
      const pageMatches = Array.from(inner.matchAll(/p\.\s*(\d+)/gi));
      if (pageMatches.length === 0) return fullMatch;

      const anyValid = pageMatches.some((m) =>
        availablePages.has(Number(m[1]))
      );
      if (!anyValid) return fullMatch;

      return pageMatches
        .map((m) => {
          const pageNum = Number(m[1]);
          return availablePages.has(pageNum)
            ? `[p. ${pageNum}](${CITE_HREF_PREFIX}${pageNum})`
            : `[p. ${pageNum}]`;
        })
        .join(" ");
    }
  );
}

export function findCitationForPage(
  citations: CitationItem[],
  pageNumber: number
): CitationItem | undefined {
  return citations
    .filter((c) => c.pageNumber === pageNumber)
    .sort((a, b) => b.similarity - a.similarity)[0];
}
