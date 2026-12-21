import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  buildUserStoragePath,
  validateUploadRequest,
} from "@/lib/uploads/validation";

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

  let body: { fileName?: unknown; mimeType?: unknown; fileSizeBytes?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const validation = validateUploadRequest({
    fileName: typeof body.fileName === "string" ? body.fileName : "",
    mimeType: typeof body.mimeType === "string" ? body.mimeType : "",
    fileSizeBytes:
      typeof body.fileSizeBytes === "number" ? body.fileSizeBytes : 0,
  });

  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const documentId = crypto.randomUUID();
  const storagePath = buildUserStoragePath(
    user.id,
    documentId,
    validation.safeFileName
  );

  const { error: insertError } = await supabase.from("documents").insert({
    id: documentId,
    user_id: user.id,
    title: validation.title,
    file_name: validation.safeFileName,
    file_type: validation.fileType,
    file_size_bytes: validation.fileSizeBytes,
    storage_path: storagePath,
    status: "pending",
  });

  if (insertError) {
    return NextResponse.json(
      { error: `Failed to register document: ${insertError.message}` },
      { status: 500 }
    );
  }

  const { data: signedData, error: signError } = await supabase.storage
    .from("documents")
    .createSignedUploadUrl(storagePath);

  if (signError || !signedData) {
    await supabase.from("documents").delete().eq("id", documentId);
    return NextResponse.json(
      {
        error: `Failed to create signed upload URL: ${
          signError?.message ?? "Unknown storage error"
        }`,
      },
      { status: 500 }
    );
  }

  return NextResponse.json({
    documentId,
    storagePath,
    signedUrl: signedData.signedUrl,
    token: signedData.token,
  });
}
