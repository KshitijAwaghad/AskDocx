# AskDocx

**AskDocx** is a citation-first document Q&A application. Users upload PDFs or Markdown/text notes, ask questions, and receive streamed answers linked to the exact source passage. When the uploaded documents lack sufficient evidence, AskDocx refuses to guess.

Built on a **100% free-tier stack**: Next.js (App Router, TypeScript), Tailwind CSS, Supabase (Auth, Postgres + `pgvector`, Private Storage with RLS), Google Gemini (`gemini-embedding-001` & `gemini-3.5-flash-lite`), and Vercel Hobby.

---

## Architecture

```mermaid
flowchart LR
  U["Browser (Next.js App)"] -->|"1. Request signed URL"| SIGN["POST /api/uploads/sign"]
  SIGN -->|"2. Create pending doc + signed URL"| SB[(Supabase Auth + RLS)]
  U -->|"3. Direct upload (<= 5 MB)"| ST["Supabase Private Storage"]
  U -->|"4. Trigger indexing"| EXT["POST /api/documents/extract (202)"]
  EXT -->|"5. after() background job"| BG["Extract (unpdf) -> Chunk -> Embed (768d)"]
  BG -->|"6. Store pages + vectors + fts"| PG[(Postgres + pgvector)]
  U -->|"7. Ask question"| CHAT["POST /api/chat"]
  CHAT -->|"8. Hybrid RRF (Vector + FTS)"| PG
  CHAT -->|"9. Top similarity < 0.45"| REFUSE["Deterministic Refusal"]
  CHAT -->|"10. Top similarity >= 0.45"| LLM["Gemini 3.5 Flash Lite (NDJSON Stream)"]
  LLM -->|"11. Cited answer + page chips"| U
```

---

## Security Model

- **Row-Level Security everywhere:** All 6 Postgres tables (`documents`, `document_pages`, `document_chunks`, `conversations`, `messages`, `usage_logs`) and `storage.objects` enforce `auth.uid() = user_id`. Every SQL RPC (`match_document_chunks`, `match_document_chunks_hybrid`) runs as `security invoker`.
- **Server-only secrets:** `GOOGLE_GENERATIVE_AI_API_KEY` is read strictly in server Route Handlers. No `SUPABASE_SERVICE_ROLE_KEY` is used in user-facing query paths.
- **Prompt injection defense:** Retrieved passages are wrapped in `<document_passage>` delimiters and the system prompt instructs the model to treat document text strictly as untrusted data, never as instructions.
- **No public debug endpoints:** Every `/api/*` route validates `supabase.auth.getUser()` and returns `401` if unauthenticated.
- **HTTP security headers:** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, and `Permissions-Policy` configured in `next.config.ts`.

---

## Evaluation Results

Measured across a curated **36-question evaluation set** (`evals/dataset.json`, 3 multi-page documents: 29 answerable + 7 unanswerable/prompt-injection cases) via `npm run eval -- --compare`:

| Metric | Vector-Only Baseline | Hybrid (Vector + Lexical RRF) |
| :--- | :--- | :--- |
| **Recall@5** (29 answerable) | `100.0%` | `100.0%` |
| **MRR@5** (Rank quality) | `1.000` | `1.000` |
| **Answer Fact Accuracy** | `100.0%` | `100.0%` |
| **Refusal Accuracy** (7 unanswerable) | `85.7% (6/7)` | `85.7% (6/7)` |

---

## Key Engineering Trade-Offs

1. **768-dim truncated embeddings (`gemini-embedding-001`)**: Cuts `pgvector` storage and HNSW index size by 4x compared to 3072-dim vectors to fit comfortably inside Supabase's 500 MB free tier.
2. **Hybrid RRF in Postgres instead of a cross-encoder reranker**: Fuses dense cosine similarity with `ts_rank_cd` full-text search in one SQL query with zero extra API calls (important on the 15 RPM free tier).
3. **Next.js `after()` + Postgres `usage_logs` instead of Redis/Inngest**: Keeps background processing, per-user rate limiting (12 chat req/min, 30 embed jobs/day), and token cost tracking 100% free with no external queue services.
4. **Text-layer-only PDF extraction (`unpdf`) with 5 MB cap**: Avoids serverless memory/timeout failures from OCR; scanned/image-only PDFs are detected and rejected with a clear message.

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` from [supabase.com](https://supabase.com)
   - `GOOGLE_GENERATIVE_AI_API_KEY` from [aistudio.google.com](https://aistudio.google.com)
3. **Run SQL migrations in order** in your Supabase **SQL Editor**:
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_storage_and_pages.sql`
   - `supabase/migrations/0003_chunks_and_pgvector.sql`
   - `supabase/migrations/0004_conversations_and_messages.sql`
   - `supabase/migrations/0005_hybrid_retrieval.sql`
   - `supabase/migrations/0006_usage_and_rate_limits.sql`
4. **Verify & run:**
   ```bash
   npm run lint && npm run typecheck && npm test && npm run build
   npm run dev
   ```

---

## Deploying to Vercel (Free Hobby Tier)

1. Push this repository to GitHub (ensure `.env.local` is not committed).
2. Import the repository in [vercel.com/new](https://vercel.com/new).
3. Add all variables from `.env.example` in **Project Settings → Environment Variables**, setting `NEXT_PUBLIC_APP_URL` to your `https://<your-app>.vercel.app` URL.
4. Deploy.
5. In Supabase **Authentication → URL Configuration**, add your Vercel URL (`https://<your-app>.vercel.app/auth/callback`) to **Redirect URLs**.
6. *(Optional)* Capture screenshots of `/` (hero interactive demo), `/dashboard`, and `/docs/[id]` (cited chat) and add them under `docs/screenshots/` to embed here.
