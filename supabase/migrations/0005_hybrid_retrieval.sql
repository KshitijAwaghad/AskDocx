-- Milestone 8: Hybrid retrieval (pgvector cosine + Postgres full-text search via RRF)

create or replace function public.match_document_chunks_hybrid(
  query_text text,
  query_embedding vector(768),
  match_document_id uuid,
  match_count integer default 5,
  rrf_k integer default 60
)
returns table (
  id uuid,
  document_id uuid,
  chunk_index integer,
  page_number integer,
  content text,
  similarity double precision,
  hybrid_score double precision
)
language sql
stable
security invoker
set search_path = public
as $$
  with vector_ranked as (
    select
      dc.id,
      dc.document_id,
      dc.chunk_index,
      dc.page_number,
      dc.content,
      1 - (dc.embedding <=> query_embedding) as similarity,
      row_number() over (order by dc.embedding <=> query_embedding) as rank_ix
    from public.document_chunks dc
    where dc.document_id = match_document_id
      and dc.user_id = auth.uid()
    order by dc.embedding <=> query_embedding
    limit 20
  ),
  fts_ranked as (
    select
      dc.id,
      row_number() over (
        order by ts_rank_cd(dc.fts, websearch_to_tsquery('english', query_text)) desc
      ) as rank_ix
    from public.document_chunks dc
    where dc.document_id = match_document_id
      and dc.user_id = auth.uid()
      and dc.fts @@ websearch_to_tsquery('english', query_text)
    limit 20
  )
  select
    v.id,
    v.document_id,
    v.chunk_index,
    v.page_number,
    v.content,
    v.similarity,
    (1.0 / (rrf_k + v.rank_ix)) + coalesce(1.0 / (rrf_k + f.rank_ix), 0.0) as hybrid_score
  from vector_ranked v
  left join fts_ranked f on v.id = f.id
  order by hybrid_score desc, v.similarity desc
  limit greatest(1, least(match_count, 20));
$$;
