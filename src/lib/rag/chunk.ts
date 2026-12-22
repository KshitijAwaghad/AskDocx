import type { ExtractedPage } from "@/lib/rag/extract";

export interface TextChunk {
  chunkIndex: number;
  pageNumber: number;
  content: string;
  tokenCount: number;
}

export interface ChunkOptions {
  targetChars?: number;
  overlapChars?: number;
}

const DEFAULT_TARGET_CHARS = 1000;
const DEFAULT_OVERLAP_CHARS = 180;

export function estimateTokenCount(text: string): number {
  return Math.max(1, Math.ceil(text.trim().length / 4));
}

function findSplitPoint(text: string, maxLen: number): number {
  if (text.length <= maxLen) return text.length;

  const minSplit = Math.floor(maxLen * 0.55);

  const paragraphBreak = text.lastIndexOf("\n\n", maxLen);
  if (paragraphBreak >= minSplit) return paragraphBreak + 2;

  const sentenceBreak = Math.max(
    text.lastIndexOf(". ", maxLen),
    text.lastIndexOf("? ", maxLen),
    text.lastIndexOf("! ", maxLen),
    text.lastIndexOf("\n", maxLen)
  );
  if (sentenceBreak >= minSplit) return sentenceBreak + 1;

  const wordBreak = text.lastIndexOf(" ", maxLen);
  if (wordBreak >= minSplit) return wordBreak + 1;

  return maxLen;
}

function splitPageText(
  text: string,
  targetChars: number,
  overlapChars: number
): string[] {
  const cleaned = text.trim();
  if (!cleaned) return [];
  if (cleaned.length <= targetChars) return [cleaned];

  const pieces: string[] = [];
  let start = 0;

  while (start < cleaned.length) {
    const remaining = cleaned.slice(start);
    if (remaining.length <= targetChars) {
      pieces.push(remaining.trim());
      break;
    }

    const splitOffset = findSplitPoint(remaining, targetChars);
    const piece = remaining.slice(0, splitOffset).trim();
    if (piece.length > 0) {
      pieces.push(piece);
    }

    const advance = Math.max(1, splitOffset - overlapChars);
    start += advance;
  }

  return pieces;
}

export function chunkPages(
  pages: ExtractedPage[],
  options: ChunkOptions = {}
): TextChunk[] {
  const targetChars = options.targetChars ?? DEFAULT_TARGET_CHARS;
  const overlapChars = Math.min(
    options.overlapChars ?? DEFAULT_OVERLAP_CHARS,
    Math.floor(targetChars / 2)
  );

  const chunks: TextChunk[] = [];
  let chunkIndex = 0;

  for (const page of pages) {
    const pagePieces = splitPageText(page.content, targetChars, overlapChars);
    for (const content of pagePieces) {
      chunks.push({
        chunkIndex,
        pageNumber: page.pageNumber,
        content,
        tokenCount: estimateTokenCount(content),
      });
      chunkIndex += 1;
    }
  }

  return chunks;
}
