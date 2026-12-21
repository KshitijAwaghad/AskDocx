import { extractText } from "unpdf";
import type { AllowedFileType } from "@/lib/uploads/validation";

export interface ExtractedPage {
  pageNumber: number;
  content: string;
}

export interface ExtractionResult {
  pages: ExtractedPage[];
  pageCount: number;
  totalChars: number;
}

const MIN_EXTRACTED_CHARS = 20;

function normalizeText(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function extractTextFromBuffer(
  buffer: ArrayBuffer | Uint8Array,
  fileType: AllowedFileType
): Promise<ExtractionResult> {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);

  if (fileType === "txt" || fileType === "md") {
    const decoded = normalizeText(new TextDecoder("utf-8").decode(bytes));
    if (decoded.replace(/\s+/g, "").length < MIN_EXTRACTED_CHARS) {
      throw new Error("Document contains too little text to index.");
    }
    return {
      pages: [{ pageNumber: 1, content: decoded }],
      pageCount: 1,
      totalChars: decoded.length,
    };
  }

  const { text, totalPages } = await extractText(bytes, { mergePages: false });
  const rawPages = Array.isArray(text) ? text : [String(text ?? "")];

  const pages: ExtractedPage[] = rawPages
    .map((pageText, index) => ({
      pageNumber: index + 1,
      content: normalizeText(pageText),
    }))
    .filter((p) => p.content.length > 0);

  const nonWhitespaceChars = pages.reduce(
    (sum, p) => sum + p.content.replace(/\s+/g, "").length,
    0
  );

  if (nonWhitespaceChars < MIN_EXTRACTED_CHARS) {
    throw new Error(
      "No selectable text found. Scanned or image-only PDFs are not supported yet."
    );
  }

  const totalChars = pages.reduce((sum, p) => sum + p.content.length, 0);

  return {
    pages,
    pageCount: totalPages || pages.length,
    totalChars,
  };
}
