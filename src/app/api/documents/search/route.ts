import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { retrieveDocumentChunks } from "@/lib/rag/retrieve";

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

  let body: { documentId?: unknown; query?: unknown; topK?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const documentId =
    typeof body.documentId === "string" ? body.documentId.trim() : "";
  const query = typeof body.query === "string" ? body.query.trim() : "";
  const topK =
    typeof body.topK === "number" && body.topK >= 1 && body.topK <= 10
      ? Math.round(body.topK)
      : 4;

  if (!documentId || !query) {
    return NextResponse.json(
      { error: "documentId and query are required." },
      { status: 400 }
    );
  }

  try {
    const results = await retrieveDocumentChunks({
      supabase,
      documentId,
      query,
      topK,
    });
    return NextResponse.json({ results });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Vector search failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
