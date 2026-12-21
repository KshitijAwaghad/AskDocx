export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export type AllowedFileType = "pdf" | "txt" | "md";

const EXTENSION_TO_TYPE: Record<string, AllowedFileType> = {
  pdf: "pdf",
  txt: "txt",
  md: "md",
};

const ALLOWED_MIME_BY_TYPE: Record<AllowedFileType, Set<string>> = {
  pdf: new Set(["application/pdf"]),
  txt: new Set(["text/plain"]),
  // Browsers often report .md files as text/plain or empty string.
  md: new Set(["text/markdown", "text/x-markdown", "text/plain", ""]),
};

export interface UploadValidationInput {
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
}

export interface ValidatedUpload {
  ok: true;
  safeFileName: string;
  title: string;
  fileType: AllowedFileType;
  fileSizeBytes: number;
}

export interface InvalidUpload {
  ok: false;
  error: string;
}

export function sanitizeFileName(rawName: string): string {
  const base = rawName.split(/[/\\]/).pop() ?? "document";
  const cleaned = base
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "document";
}

export function validateUploadRequest(
  input: UploadValidationInput
): ValidatedUpload | InvalidUpload {
  const safeFileName = sanitizeFileName(input.fileName);
  const ext = safeFileName.split(".").pop()?.toLowerCase() ?? "";
  const fileType = EXTENSION_TO_TYPE[ext];

  if (!fileType) {
    return {
      ok: false,
      error: "Unsupported file type. Upload a .pdf, .txt, or .md file.",
    };
  }

  const normalizedMime = input.mimeType.trim().toLowerCase();
  if (!ALLOWED_MIME_BY_TYPE[fileType].has(normalizedMime)) {
    return {
      ok: false,
      error: `Invalid MIME type (${normalizedMime || "unknown"}) for .${fileType} file.`,
    };
  }

  if (
    !Number.isFinite(input.fileSizeBytes) ||
    input.fileSizeBytes <= 0
  ) {
    return {
      ok: false,
      error: "File appears to be empty.",
    };
  }

  if (input.fileSizeBytes > MAX_FILE_SIZE_BYTES) {
    return {
      ok: false,
      error: "File exceeds the 5 MB size limit.",
    };
  }

  const title = safeFileName.replace(/\.[^.]+$/, "") || safeFileName;

  return {
    ok: true,
    safeFileName,
    title,
    fileType,
    fileSizeBytes: Math.round(input.fileSizeBytes),
  };
}

export function buildUserStoragePath(
  userId: string,
  documentId: string,
  safeFileName: string
): string {
  return `${userId}/${documentId}/${safeFileName}`;
}
