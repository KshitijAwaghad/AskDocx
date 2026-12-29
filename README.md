# AskDocx

**Citation-first document Q&A.** Upload PDFs or Markdown/text notes, ask questions across a single file or your entire library, and verify every claim against its exact source passage. When the documents lack sufficient evidence, AskDocx explicitly refuses instead of guessing.

[![Next.js 16](https://img.shields.io/badge/Next.js-16_App_Router-141413?style=flat-square)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-0F5C54?style=flat-square)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres_%2B_pgvector-0F5C54?style=flat-square)](https://supabase.com/)
[![Gemini API](https://img.shields.io/badge/Google_Gemini-Free_Tier-575652?style=flat-square)](https://aistudio.google.com/)
[![Tests](https://img.shields.io/badge/Tests-32_Unit_%2B_4_E2E-15803D?style=flat-square)](#verification--testing)

> Built on a **100% free-tier stack** (Vercel Hobby, Supabase Free, Google AI Studio Free) with production-grade Row-Level Security, hybrid vector + full-text retrieval, and reproducible evaluation benchmarks.

---

## Key Features

- **Zero-Cost Interactive Hero Demo (`/`)**: Split-desk sample brief with animated SVG citation connectors, Floating UI evidence popovers, reduced-motion support, and an unanswerable refusal demo—no login or API calls required.
- **Direct Signed-URL Uploads (`/dashboard`)**: Validates `.pdf`, `.txt`, and `.md` files (`<= 5 MB`) and uploads directly from the browser to a private user-scoped Supabase Storage bucket.
- **Background Indexing (`after()`)**: Extracts per-page text (`unpdf`), splits text into sentence-aware overlapping chunks, and stores `768`-dim `gemini-embedding-001` vectors + Postgres `tsvector` indexes in the background while the UI polls status.
- **Hybrid Retrieval (Dense + Lexical RRF)**: Combines `pgvector` cosine similarity with Postgres `ts_rank_cd` full-text search via Reciprocal Rank Fusion (`k = 60`) so both semantic concepts and exact error codes/flags rank accurately.
- **Streaming Cited Chat & Signed PDF Viewer (`/docs/[id]`)**: Streams Markdown answers with inline `[p. X]` Floating UI evidence popovers, click-to-highlight passages, and a `Passages | PDF` toggle that jumps directly to `#page=X`.
- **Cross-Document Workspace (`/workspace`)**: Filter across any subset of your ready documents and ask questions with document-level citations (`[Document · p. X]`).
- **Honest Refusal Gate**: Short-circuits before generation when retrieval similarity is below `0.45`, and streams a live `Refusal · Weak Evidence` card whenever the grounded model determines the passages lack an answer.
- **Rate Limiting & Token Cost Tracking**: Postgres-backed sliding-window limits (`12 chat/min`, `30 embed/day`) protect free-tier quotas and surface 30-day token usage on `/dashboard`.

---

## Architecture

```mermaid
flowchart LR
  U["Browser (Next.js App)"] -->|"1. Request signed URL"| SIGN["POST /api/uploads/sign"]
  SIGN -->|"2. Pending doc + signed URL"| SB[("Supabase Auth + RLS")]
  U -->|"3. Direct upload (<= 5 MB)"| ST["Private Storage Bucket"]
  U -->|"4. Trigger indexing"| EXT["POST /api/documents/extract (202)"]
  EXT -->|"5. after() background job"| BG["Extract -> Chunk -> Embed (768d)"]
  BG -->|"6. Save pages, vectors & fts"| PG[("Postgres + pgvector")]
  U -->|"7. Ask question"| CHAT["POST /api/chat"]
  CHAT -->|"8. Hybrid RRF (Vector + FTS)"| PG
  CHAT -->|"9. Weak evidence (< 0.45)"| REFUSE["Deterministic Refusal"]
  CHAT -->|"10. Grounded prompt"| LLM["Gemini 3.5 Flash Lite (NDJSON)"]
  LLM -->|"11. Streamed Markdown + [p. X]"| U
```

---

## Tech Stack (100% Free Tier)

| Layer | Choice | Why |
| :--- | :--- | :--- |
| **Framework** | Next.js 16 (App Router, TypeScript) | Server Components, streaming Route Handlers, `after()` background jobs, and `proxy.ts` edge session handling. |
| **Styling & Motion** | Tailwind CSS v4 + CSS Tokens + Floating UI | Restrained *Archival Broadsheet* editorial palette, GPU-composited animations, `prefers-reduced-motion` support, and accessible popovers. |
| **Database & Vectors** | Supabase (Postgres + `pgvector` + `tsvector`) | Unified relational data, HNSW vector search, and GIN full-text search with native Row-Level Security. |
| **Auth & Storage** | Supabase Auth + Private Storage | Email/password + Google/GitHub OAuth, with signed upload/download URLs scoped by `auth.uid()`. |
| **AI & Embeddings** | Vercel AI SDK (`ai`) + `@ai-sdk/google` | Free-tier `gemini-embedding-001` (`768d`) and `gemini-3.5-flash-lite` via Google AI Studio. |
| **Testing & CI** | Vitest + Playwright + Lighthouse CI | 32 unit tests, 4 Chromium E2E tests, and automated 90+ Lighthouse gates in GitHub Actions. |

---

## Security Model

1. **Row-Level Security Everywhere**: All 6 Postgres tables (`documents`, `document_pages`, `document_chunks`, `conversations`, `messages`, `usage_logs`) and `storage.objects` enforce `auth.uid() = user_id`. Both retrieval RPCs (`match_document_chunks`, `match_document_chunks_hybrid`, `match_all_documents_hybrid`) run as `security invoker`.
2. **Server-Only Secrets**: `GOOGLE_GENERATIVE_AI_API_KEY` is read strictly on the server. `SUPABASE_SERVICE_ROLE_KEY` is never used in user-facing query paths.
3. **Prompt Injection Defense**: Retrieved passages are wrapped in `<document_passage>` delimiters and the system prompt instructs the model to treat document text strictly as untrusted data, never as instructions.
4. **Hardened Headers & CSP**: `next.config.ts` sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, and `Permissions-Policy`. `src/lib/supabase/proxy.ts` issues a per-request cryptographic `nonce` and `Content-Security-Policy` (`frame-ancestors 'none'`, `object-src 'none'`, scoped Supabase `connect-src`/`frame-src`).
5. **No Public Debug Endpoints**: Every `/api/*` route validates `supabase.auth.getUser()` and returns `401` if unauthenticated.

---

## Measured Evaluation Results

Evaluated against two reproducible datasets in `evals/`:
- **End-to-End QA Suite (`npm run eval -- --compare`)**: 36 curated questions across 3 multi-page documents (29 answerable + 7 unanswerable/prompt-injection cases).
- **Large Handbook Retrieval Benchmark (`npm run eval:large`)**: 54-page technical handbook with 30 queries targeting buried error codes and config flags among overlapping operational prose.

| Benchmark & Metric | Vector-Only Baseline | Hybrid (Vector + Lexical RRF) |
| :--- | :--- | :--- |
| **54-Page Handbook — MRR@5** (27 answerable) | `0.982` | **`1.000`** |
| **54-Page Handbook — Recall@3 / Recall@5** | `100.0%` | `100.0%` |
| **36-Question Suite — Recall@5** (29 answerable) | `100.0%` | `100.0%` |
| **36-Question Suite — Answer Fact Accuracy** | `100.0%` | `100.0%` |
| **36-Question Suite — Refusal Accuracy** (7 unanswerable/injection) | `85.7% (6/7)` | `85.7% (6/7)` |

> **Key finding:** On the 54-page domain-matched handbook, cosine similarity for out-of-scope questions still cleared `0.45`, confirming that pairing the pre-LLM similarity floor with a strict grounded system prompt is essential for catching in-domain unanswerable queries.

---

## Engineering Trade-Offs

- **768-dim truncated embeddings (`gemini-embedding-001`)**: Cuts `pgvector` storage and HNSW index size by 4x compared to 3072-dim vectors to fit comfortably inside Supabase's 500 MB free tier.
- **Postgres Hybrid RRF over a cross-encoder reranker**: Fuses dense similarity with `ts_rank_cd` in one SQL query with zero extra API calls—critical under Gemini's 15 RPM free-tier limit.
- **Next.js `after()` + Postgres `usage_logs` over Redis/Inngest**: Keeps background processing, rate limiting, and token tracking 100% free with zero extra infrastructure, bounded only by single-invocation serverless limits (mitigated by our 5 MB upload cap).
- **Native browser PDF viewer (`<iframe src="signedUrl#page=N">`) over `pdfjs-dist`**: Adds 0 KB to the client JS bundle and avoids Turbopack worker-bundling complexity while preserving instant `#page=` citation jumps.

---

## Project Structure

```text
AskDocs/
├── e2e/                    # Playwright Chromium E2E tests (hero, reduced-motion, mobile, auth)
├── evals/                  # 36-question QA suite, 54-page retrieval benchmark & runners
├── src/
│   ├── app/
│   │   ├── (marketing)/    # Landing page (/) with interactive HeroDemo & ScrollWalkthrough
│   │   ├── (auth)/         # /login, /auth/callback, /auth/signout
│   │   ├── (app)/          # Protected /dashboard, /docs/[id], /workspace
│   │   └── api/            # /uploads/sign, /documents/[id|extract|search], /chat
│   ├── components/         # UI primitives (Floating UI popovers), landing, dashboard, docs
│   └── lib/
│       ├── rag/            # extract, chunk, embed, hybrid RRF, retrieve, prompt, inline-citations
│       ├── security/       # Nonce-based CSP builder
│       ├── supabase/       # Server, browser, config, and Next.js 16 proxy session handler
│       └── rate-limit.ts   # Postgres sliding-window rate limiter & token cost estimator
├── supabase/migrations/    # 0001–0007 SQL migrations (tables, Storage RLS, pgvector, RRF)
└── tests/                  # 11 Vitest test files (32 unit tests)
```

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
   - `supabase/migrations/0007_cross_doc_retrieval.sql`
4. **Start the dev server:**
   ```bash
   npm run dev
   ```

---

## Verification & Testing

```bash
npm run lint        # ESLint
npm run typecheck   # TypeScript strict check
npm test            # 11 Vitest files (32 unit tests)
npm run build       # Production Next.js build
npm run test:e2e    # 4 Playwright Chromium E2E tests
npm run eval        # 36-question baseline QA evaluation
npm run eval:large  # 54-page Vector vs. Hybrid RRF retrieval benchmark
```

---

## Deploying to Vercel (Free Hobby Tier)

1. Push this repository to GitHub (`.env.local` and eval caches are gitignored).
2. Import the repository at [vercel.com/new](https://vercel.com/new).
3. Add all variables from `.env.example` in **Project Settings → Environment Variables**, setting `NEXT_PUBLIC_APP_URL` to your `https://<your-app>.vercel.app` URL.
4. Deploy.
5. In Supabase **Authentication → URL Configuration**, add `https://<your-app>.vercel.app/auth/callback` to **Redirect URLs** (and optionally enable **Google** / **GitHub** under **Authentication → Providers** for one-click OAuth).
