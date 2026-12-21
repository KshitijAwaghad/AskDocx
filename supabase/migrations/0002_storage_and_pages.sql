-- Milestone 4: Private Storage bucket + Storage RLS + extracted document pages

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'documents',
  'documents',
  false,
  5242880,
  array['application/pdf', 'text/plain', 'text/markdown']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['application/pdf', 'text/plain', 'text/markdown'];

create policy "Users can upload to their own folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can read their own files"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can delete their own files"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create table if not exists public.document_pages (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  page_number integer not null check (page_number >= 1),
  content text not null,
  char_count integer not null check (char_count >= 0),
  created_at timestamptz not null default now(),
  unique (document_id, page_number)
);

create index if not exists document_pages_doc_page_idx
  on public.document_pages (document_id, page_number);

alter table public.document_pages enable row level security;

create policy "Users can view their own document pages"
  on public.document_pages for select
  using (auth.uid() = user_id);

create policy "Users can insert their own document pages"
  on public.document_pages for insert
  with check (auth.uid() = user_id);

create policy "Users can delete their own document pages"
  on public.document_pages for delete
  using (auth.uid() = user_id);
