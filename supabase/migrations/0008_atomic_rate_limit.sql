-- Milestone 10+: Atomic per-user rate limiting with advisory locks & usage update policy

create policy "Users can update their own usage logs"
  on public.usage_logs for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create or replace function public.consume_rate_limit(
  p_operation text,
  p_model text,
  p_input_tokens integer default 0,
  p_output_tokens integer default 0,
  p_estimated_cost_usd numeric default 0
)
returns table (
  allowed boolean,
  remaining integer,
  retry_after_seconds integer,
  log_id uuid
)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_max_requests integer;
  v_window_seconds integer;
  v_recent_count integer;
  v_log_id uuid;
begin
  if v_user_id is null then
    raise exception 'Unauthorized';
  end if;

  if p_operation = 'chat' then
    v_max_requests := 12;
    v_window_seconds := 60;
  elsif p_operation = 'embed' then
    v_max_requests := 30;
    v_window_seconds := 86400;
  else
    raise exception 'Invalid usage operation: %', p_operation;
  end if;

  -- Serialize concurrent requests for the same user and operation until commit/rollback.
  perform pg_advisory_xact_lock(hashtext(v_user_id::text || ':' || p_operation));

  select count(*)::integer
  into v_recent_count
  from public.usage_logs ul
  where ul.user_id = v_user_id
    and ul.operation = p_operation
    and ul.created_at >= now() - make_interval(secs => v_window_seconds);

  if v_recent_count >= v_max_requests then
    return query select false, 0, v_window_seconds, null::uuid;
    return;
  end if;

  insert into public.usage_logs (
    user_id,
    operation,
    model,
    input_tokens,
    output_tokens,
    estimated_cost_usd
  )
  values (
    v_user_id,
    p_operation,
    p_model,
    greatest(0, coalesce(p_input_tokens, 0)),
    greatest(0, coalesce(p_output_tokens, 0)),
    greatest(0, coalesce(p_estimated_cost_usd, 0))
  )
  returning id into v_log_id;

  return query
    select
      true,
      greatest(0, v_max_requests - v_recent_count - 1),
      0,
      v_log_id;
end;
$$;
