import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { estimateTokenCount } from "@/lib/rag/chunk";
import { EMBEDDING_MODEL_ID } from "@/lib/rag/embed";
import { retrieveDocumentChunks } from "@/lib/rag/retrieve";
import { consumeRateLimit, validateQueryLength } from "@/lib/rate-limit";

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

  const lengthCheck = validateQueryLength(query);
  if (!lengthCheck.ok) {
    return NextResponse.json({ error: lengthCheck.error }, { status: 400 });
  }

  const rateLimit = await consumeRateLimit({
    supabase,
    operation: "embed",
    model: EMBEDDING_MODEL_ID,
    inputTokens: estimateTokenCount(query),
    outputTokens: 0,
  });

  if (rateLimit.error) {
    return NextResponse.json({ error: rateLimit.error }, { status: 503 });
  }

  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Daily embedding limit reached. Try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      }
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
