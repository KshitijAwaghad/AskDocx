-- Upgrade 4: Cross-document hybrid retrieval + nullable conversation document_id

alter table public.conversations
  alter column document_id drop not null;

create or replace function public.match_all_documents_hybrid(
  query_text text,
  query_embedding vector(768),
  match_document_ids uuid[] default null,
  match_count integer default 6,
  rrf_k integer default 60
)
returns table (
  id uuid,
  document_id uuid,
  document_title text,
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
      d.title as document_title,
      dc.chunk_index,
      dc.page_number,
      dc.content,
      1 - (dc.embedding <=> query_embedding) as similarity,
      row_number() over (order by dc.embedding <=> query_embedding) as rank_ix
    from public.document_chunks dc
    inner join public.documents d on d.id = dc.document_id
    where dc.user_id = auth.uid()
      and d.user_id = auth.uid()
      and d.status = 'ready'
      and (match_document_ids is null or dc.document_id = any(match_document_ids))
    order by dc.embedding <=> query_embedding
    limit 25
  ),
  fts_ranked as (
    select
      dc.id,
      row_number() over (
        order by ts_rank_cd(dc.fts, websearch_to_tsquery('english', query_text)) desc
      ) as rank_ix
    from public.document_chunks dc
    inner join public.documents d on d.id = dc.document_id
    where dc.user_id = auth.uid()
      and d.user_id = auth.uid()
      and d.status = 'ready'
      and (match_document_ids is null or dc.document_id = any(match_document_ids))
      and dc.fts @@ websearch_to_tsquery('english', query_text)
    limit 25
  )
  select
    v.id,
    v.document_id,
    v.document_title,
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
