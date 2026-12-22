import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { extractTextFromBuffer } from "@/lib/rag/extract";
import { chunkPages } from "@/lib/rag/chunk";
import { embedTexts } from "@/lib/rag/embed";
import type { AllowedFileType } from "@/lib/uploads/validation";

export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { documentId?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const documentId =
    typeof body.documentId === "string" ? body.documentId.trim() : "";
  if (!documentId) {
    return NextResponse.json(
      { error: "documentId is required." },
      { status: 400 }
    );
  }

  const { data: doc, error: fetchError } = await supabase
    .from("documents")
    .select("id, file_type, storage_path")
    .eq("id", documentId)
    .single();

  if (fetchError || !doc) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  await supabase
    .from("documents")
    .update({ status: "processing", error_message: null })
    .eq("id", documentId);

  const { data: fileBlob, error: downloadError } = await supabase.storage
    .from("documents")
    .download(doc.storage_path);

  if (downloadError || !fileBlob) {
    const message = downloadError?.message ?? "Could not download file.";
    await supabase
      .from("documents")
      .update({ status: "failed", error_message: message })
      .eq("id", documentId);
    return NextResponse.json({ error: message }, { status: 500 });
  }

  try {
    const buffer = await fileBlob.arrayBuffer();
    const extracted = await extractTextFromBuffer(
      buffer,
      doc.file_type as AllowedFileType
    );

    await supabase
      .from("document_pages")
      .delete()
      .eq("document_id", documentId);

    const pageRows = extracted.pages.map((page) => ({
      document_id: documentId,
      user_id: user.id,
      page_number: page.pageNumber,
      content: page.content,
      char_count: page.content.length,
    }));

    const { error: pagesError } = await supabase
      .from("document_pages")
      .insert(pageRows);

    if (pagesError) {
      throw new Error(`Failed to save extracted pages: ${pagesError.message}`);
    }

    const chunks = chunkPages(extracted.pages);
    const embeddings = await embedTexts(chunks.map((c) => c.content));

    await supabase
      .from("document_chunks")
      .delete()
      .eq("document_id", documentId);

    if (chunks.length > 0) {
      const chunkRows = chunks.map((chunk, idx) => ({
        document_id: documentId,
        user_id: user.id,
        chunk_index: chunk.chunkIndex,
        page_number: chunk.pageNumber,
        content: chunk.content,
        token_count: chunk.tokenCount,
        embedding: JSON.stringify(embeddings[idx]),
      }));

      const { error: chunksError } = await supabase
        .from("document_chunks")
        .insert(chunkRows);

      if (chunksError) {
        throw new Error(`Failed to save chunks: ${chunksError.message}`);
      }
    }

    await supabase
      .from("documents")
      .update({
        status: "ready",
        page_count: extracted.pageCount,
        chunk_count: chunks.length,
        error_message: null,
      })
      .eq("id", documentId);

    return NextResponse.json({
      documentId,
      pageCount: extracted.pageCount,
      chunkCount: chunks.length,
      totalChars: extracted.totalChars,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Text extraction failed.";
    await supabase
      .from("documents")
      .update({ status: "failed", error_message: message })
      .eq("id", documentId);

    return NextResponse.json({ error: message }, { status: 422 });
  }
}
