-- Milestone 9: Usage tracking and per-user rate limiting

create table if not exists public.usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  operation text not null check (operation in ('embed', 'chat')),
  model text not null,
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  estimated_cost_usd numeric(10, 6) not null default 0 check (estimated_cost_usd >= 0),
  created_at timestamptz not null default now()
);

create index if not exists usage_logs_user_created_idx
  on public.usage_logs (user_id, created_at desc);

alter table public.usage_logs enable row level security;

create policy "Users can view their own usage logs"
  on public.usage_logs for select
  using (auth.uid() = user_id);

create policy "Users can insert their own usage logs"
  on public.usage_logs for insert
  with check (auth.uid() = user_id);
