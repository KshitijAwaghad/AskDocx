"use client";

import ReactMarkdown from "react-markdown";
import type { CitationItem } from "@/lib/rag/prompt";
import {
  CITE_HREF_PREFIX,
  findCitationForPage,
  injectCitationLinks,
} from "@/lib/rag/inline-citations";
import { CitationChip } from "@/components/ui/CitationChip";

interface CitedMarkdownProps {
  content: string;
  citations: CitationItem[];
  highlightedChunkId: string | null;
  onJumpToChunk: (chunkId: string) => void;
}

export function CitedMarkdown({
  content,
  citations,
  highlightedChunkId,
  onJumpToChunk,
}: CitedMarkdownProps) {
  const processed = injectCitationLinks(content, citations);

  return (
    <div className="mt-1.5 space-y-2.5 text-sm leading-relaxed text-ink">
      <ReactMarkdown
        components={{
          p: ({ children }) => <p className="leading-relaxed">{children}</p>,
          ul: ({ children }) => (
            <ul className="list-disc space-y-1 pl-5">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal space-y-1 pl-5">{children}</ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          strong: ({ children }) => (
            <strong className="font-semibold text-ink">{children}</strong>
          ),
          code: ({ children }) => (
            <code className="rounded-sm bg-subtle px-1 py-0.5 font-mono text-xs text-ink">
              {children}
            </code>
          ),
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-accent pl-3 text-ink-secondary">
              {children}
            </blockquote>
          ),
          a: ({ href, children }) => {
            if (href?.startsWith(CITE_HREF_PREFIX)) {
              const pageNum = Number(href.slice(CITE_HREF_PREFIX.length));
              const citation = findCitationForPage(citations, pageNum);
              if (citation) {
                return (
                  <span className="mx-0.5 inline-block align-baseline">
                    <CitationChip
                      label={`p. ${pageNum}`}
                      pageNumber={pageNum}
                      similarity={citation.similarity}
                      quote={citation.quote}
                      active={highlightedChunkId === citation.chunkId}
                      onClick={() => onJumpToChunk(citation.chunkId)}
                    />
                  </span>
                );
              }
            }

            const safeHref =
              href && /^https?:\/\//i.test(href) ? href : undefined;
            if (!safeHref) {
              return <span>{children}</span>;
            }
            return (
              <a
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent underline underline-offset-2 hover:text-accent-hover"
              >
                {children}
              </a>
            );
          },
        }}
      >
        {processed}
      </ReactMarkdown>
    </div>
  );
}
