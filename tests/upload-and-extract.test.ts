import { describe, expect, it } from "vitest";
import {
  buildUserStoragePath,
  MAX_FILE_SIZE_BYTES,
  sanitizeFileName,
  validateUploadRequest,
} from "@/lib/uploads/validation";
import { extractTextFromBuffer } from "@/lib/rag/extract";

describe("upload validation", () => {
  it("sanitizes path traversal and special characters", () => {
    expect(sanitizeFileName("../../secret report (final).pdf")).toBe(
      "secret-report-final-.pdf"
    );
  });

  it("accepts valid pdf, txt, and md files within the 5 MB limit", () => {
    const pdf = validateUploadRequest({
      fileName: "q4-brief.pdf",
      mimeType: "application/pdf",
      fileSizeBytes: 1024,
    });
    expect(pdf.ok).toBe(true);

    const md = validateUploadRequest({
      fileName: "notes.md",
      mimeType: "",
      fileSizeBytes: 512,
    });
    expect(md.ok).toBe(true);
  });

  it("rejects oversized files and disallowed types", () => {
    const tooBig = validateUploadRequest({
      fileName: "huge.pdf",
      mimeType: "application/pdf",
      fileSizeBytes: MAX_FILE_SIZE_BYTES + 1,
    });
    expect(tooBig.ok).toBe(false);

    const exe = validateUploadRequest({
      fileName: "malware.exe",
      mimeType: "application/octet-stream",
      fileSizeBytes: 500,
    });
    expect(exe.ok).toBe(false);
  });

  it("builds user-scoped storage paths", () => {
    expect(buildUserStoragePath("user-1", "doc-2", "brief.pdf")).toBe(
      "user-1/doc-2/brief.pdf"
    );
  });
});

describe("text extraction", () => {
  it("extracts normalized text from txt and md buffers", async () => {
    const buf = new TextEncoder().encode(
      "# Q4 Notes\r\n\r\nRevenue rose 12% year-over-year."
    );
    const result = await extractTextFromBuffer(buf, "md");
    expect(result.pageCount).toBe(1);
    expect(result.pages[0].content).toContain("Revenue rose 12%");
  });

  it("rejects empty or near-empty documents", async () => {
    const buf = new TextEncoder().encode("   too short ");
    await expect(extractTextFromBuffer(buf, "txt")).rejects.toThrow(
      "too little text"
    );
  });
});
