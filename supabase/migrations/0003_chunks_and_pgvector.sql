-- Milestone 5: pgvector extension, document_chunks table, RLS, and similarity search RPC

create extension if not exists vector;

alter table public.documents
  add column if not exists chunk_count integer;

create table if not exists public.document_chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  chunk_index integer not null check (chunk_index >= 0),
  page_number integer not null check (page_number >= 1),
  content text not null,
  token_count integer not null check (token_count >= 0),
  embedding vector(768) not null,
  fts tsvector generated always as (to_tsvector('english', content)) stored,
  created_at timestamptz not null default now(),
  unique (document_id, chunk_index)
);

create index if not exists document_chunks_user_doc_idx
  on public.document_chunks (user_id, document_id);

create index if not exists document_chunks_embedding_hnsw_idx
  on public.document_chunks
  using hnsw (embedding vector_cosine_ops);

create index if not exists document_chunks_fts_gin_idx
  on public.document_chunks
  using gin (fts);

alter table public.document_chunks enable row level security;

create policy "Users can view their own document chunks"
  on public.document_chunks for select
  using (auth.uid() = user_id);

create policy "Users can insert their own document chunks"
  on public.document_chunks for insert
  with check (auth.uid() = user_id);

create policy "Users can delete their own document chunks"
  on public.document_chunks for delete
  using (auth.uid() = user_id);

create or replace function public.match_document_chunks(
  query_embedding vector(768),
  match_document_id uuid,
  match_count integer default 5
)
returns table (
  id uuid,
  document_id uuid,
  chunk_index integer,
  page_number integer,
  content text,
  similarity double precision
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    dc.id,
    dc.document_id,
    dc.chunk_index,
    dc.page_number,
    dc.content,
    1 - (dc.embedding <=> query_embedding) as similarity
  from public.document_chunks dc
  where dc.document_id = match_document_id
    and dc.user_id = auth.uid()
  order by dc.embedding <=> query_embedding
  limit greatest(1, least(match_count, 20));
$$;
