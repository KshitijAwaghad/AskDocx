import { google } from "@ai-sdk/google";
import { streamText } from "ai";
import { type NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  retrieveCrossDocumentChunks,
  retrieveDocumentChunks,
} from "@/lib/rag/retrieve";
import {
  buildCitations,
  buildGroundedUserPrompt,
  CHAT_MODEL_ID,
  GROUNDED_SYSTEM_PROMPT,
  hasSufficientEvidence,
  REFUSAL_MESSAGE,
} from "@/lib/rag/prompt";
import {
  consumeRateLimit,
  updateTokenUsage,
  validateQueryLength,
} from "@/lib/rate-limit";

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

  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()) {
    return NextResponse.json(
      {
        error:
          "GOOGLE_GENERATIVE_AI_API_KEY is not set. Add your free Google AI Studio key to .env.local.",
      },
      { status: 500 }
    );
  }

  let body: {
    documentId?: unknown;
    documentIds?: unknown;
    scope?: unknown;
    question?: unknown;
    conversationId?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const documentId =
    typeof body.documentId === "string" ? body.documentId.trim() : "";
  const isCrossDoc = body.scope === "all" && !documentId;
  const documentIds = Array.isArray(body.documentIds)
    ? body.documentIds.filter((id): id is string => typeof id === "string")
    : undefined;
  const question =
    typeof body.question === "string" ? body.question.trim() : "";
  const requestedConversationId =
    typeof body.conversationId === "string" ? body.conversationId.trim() : "";

  if ((!documentId && !isCrossDoc) || !question) {
    return NextResponse.json(
      { error: "documentId (or scope: 'all') and question are required." },
      { status: 400 }
    );
  }

  const lengthCheck = validateQueryLength(question);
  if (!lengthCheck.ok) {
    return NextResponse.json({ error: lengthCheck.error }, { status: 400 });
  }

  if (!isCrossDoc) {
    const { data: doc, error: docError } = await supabase
      .from("documents")
      .select("id, title, status")
      .eq("id", documentId)
      .single();

    if (docError || !doc) {
      return NextResponse.json(
        { error: "Document not found." },
        { status: 404 }
      );
    }

    if (doc.status !== "ready") {
      return NextResponse.json(
        { error: "Document is not ready for Q&A yet." },
        { status: 409 }
      );
    }
  }

  const rateLimit = await consumeRateLimit({
    supabase,
    operation: "chat",
    model: CHAT_MODEL_ID,
  });

  if (rateLimit.error) {
    return NextResponse.json({ error: rateLimit.error }, { status: 503 });
  }

  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: `Rate limit reached. Please wait ${rateLimit.retryAfterSeconds}s before asking another question.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      }
    );
  }

  let conversationId = requestedConversationId;
  if (!conversationId) {
    const { data: conv, error: convError } = await supabase
      .from("conversations")
      .insert({
        user_id: user.id,
        document_id: isCrossDoc ? null : documentId,
        title: question.slice(0, 80),
      })
      .select("id")
      .single();

    if (convError || !conv) {
      return NextResponse.json(
        { error: `Failed to create conversation: ${convError?.message}` },
        { status: 500 }
      );
    }
    conversationId = conv.id;
  }

  await supabase.from("messages").insert({
    conversation_id: conversationId,
    user_id: user.id,
    role: "user",
    content: question,
    citations: [],
    refused: false,
  });

  const chunks = isCrossDoc
    ? await retrieveCrossDocumentChunks({
        supabase,
        query: question,
        documentIds,
        topK: 6,
      })
    : await retrieveDocumentChunks({
        supabase,
        documentId,
        query: question,
        topK: 5,
      });

  const sufficient = hasSufficientEvidence(chunks);
  const citations = sufficient ? buildCitations(chunks) : [];
  const encoder = new TextEncoder();

  if (!sufficient) {
    await supabase.from("messages").insert({
      conversation_id: conversationId,
      user_id: user.id,
      role: "assistant",
      content: REFUSAL_MESSAGE,
      citations: [],
      refused: true,
    });

    await updateTokenUsage({
      supabase,
      logId: rateLimit.logId,
      model: CHAT_MODEL_ID,
      inputTokens: Math.ceil(question.length / 4),
      outputTokens: 0,
    });

    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(
          encoder.encode(
            `${JSON.stringify({
              type: "meta",
              conversationId,
              citations: [],
              refused: true,
            })}\n`
          )
        );
        controller.enqueue(
          encoder.encode(
            `${JSON.stringify({ type: "delta", text: REFUSAL_MESSAGE })}\n`
          )
        );
        controller.enqueue(
          encoder.encode(`${JSON.stringify({ type: "done" })}\n`)
        );
        controller.close();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache",
      },
    });
  }

  const result = streamText({
    model: google(CHAT_MODEL_ID),
    system: GROUNDED_SYSTEM_PROMPT,
    prompt: buildGroundedUserPrompt(question, chunks),
  });

  const stream = new ReadableStream({
    async start(controller) {
      let fullText = "";
      try {
        controller.enqueue(
          encoder.encode(
            `${JSON.stringify({
              type: "meta",
              conversationId,
              citations,
              refused: false,
            })}\n`
          )
        );

        for await (const textPart of result.textStream) {
          fullText += textPart;
          controller.enqueue(
            encoder.encode(
              `${JSON.stringify({ type: "delta", text: textPart })}\n`
            )
          );
        }

        const modelRefused = fullText
          .trim()
          .toLowerCase()
          .startsWith("i cannot answer this from the uploaded document");

        await supabase.from("messages").insert({
          conversation_id: conversationId,
          user_id: user.id,
          role: "assistant",
          content: fullText,
          citations: modelRefused ? [] : citations,
          refused: modelRefused,
        });

        if (modelRefused) {
          controller.enqueue(
            encoder.encode(
              `${JSON.stringify({ type: "refused", refused: true })}\n`
            )
          );
        }

        const usage = await result.usage;
        await updateTokenUsage({
          supabase,
          logId: rateLimit.logId,
          model: CHAT_MODEL_ID,
          inputTokens: usage.inputTokens ?? 0,
          outputTokens: usage.outputTokens ?? 0,
        });

        controller.enqueue(
          encoder.encode(`${JSON.stringify({ type: "done" })}\n`)
        );
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Streaming failed.";
        controller.enqueue(
          encoder.encode(
            `${JSON.stringify({ type: "error", error: message })}\n`
          )
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache",
    },
  });
}
