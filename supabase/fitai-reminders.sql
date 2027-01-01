-- Additive, single installation. Provision the private SHA-256 digest separately.
-- Only verified pairs explicitly enabled via FitAI are added. Never edit diary data.
create schema fitai_reminders;
revoke all on schema fitai_reminders from public, anon, authenticated;
create table fitai_reminders.config (
  singleton boolean primary key default true check(singleton),
  digest bytea not null check(octet_length(digest)=32),
  endpoint text not null check(endpoint ~ '^https://[a-z0-9.-]+/api/fitai-clock$')
);
create table fitai_reminders.subscriptions (
  uid uuid primary key references auth.users(id) on delete cascade,
  chat bigint unique not null check(chat>0),
  plan jsonb not null,
  since timestamptz not null default now(),
  seen timestamptz not null default now(),
  rest_due timestamptz
);
create table fitai_reminders.claims (
  uid uuid references fitai_reminders.subscriptions on delete cascade,
  slot text not null,
  period text not null,
  claimed_at timestamptz not null default now(),
  primary key(uid,slot,period)
);
create table fitai_reminders.tickets (
  id uuid primary key default gen_random_uuid(),
  purpose text not null check(purpose in ('dispatch','setup','probe')),
  expires timestamptz not null default now() + interval '90 seconds'
);
revoke all on all tables in schema fitai_reminders from public,anon,authenticated;

-- A malformed diary must not stop other users' reminders.
create function fitai_reminders.fast_end(doc jsonb) returns timestamptz
language plpgsql stable set search_path='' as $$
begin
  return (select (f->>'end_time')::timestamptz from jsonb_array_elements(doc->'fasting_logs') f
          where f->>'status'='active' limit 1);
exception when data_exception then return null;
end $$;

create function fitai_reminders.due(at_time timestamptz)
returns table(uid uuid, chat bigint, slot text, period text)
language sql stable set search_path='' as $$
  with local_days as (
    select s.*, at_time at time zone (s.plan->>'zone') as lt
    from fitai_reminders.subscriptions s
  ), candidates as (
    select s.uid,s.chat,t.key as slot, to_char(day.d,'YYYY-MM-DD') as period,
           s.seen, s.since, (day.d+t.value::time) at time zone (s.plan->>'zone') as due
    from local_days s
    cross join lateral jsonb_each_text(s.plan->'times') t
    cross join lateral (values (s.lt::date), (s.lt::date-1)) day(d)
    where t.value is not null
  ), scheduled as (
    select c.uid,c.chat,c.slot,c.period from candidates c
    left join public.fitai_diaries d on d.user_id=c.uid
    where c.due between greatest(c.since,at_time-interval '4 minutes') and at_time
      and case
       when c.slot in ('water','water2') then
        case when d.payload->'water'->>c.period ~ '^[0-9]{1,8}$'
          then (d.payload->'water'->>c.period)::int < case when c.slot='water' then 750 else 1500 end
          else true end
       when c.slot='steps' then coalesce(d.payload->'steps'->>c.period,'0')='0'
       when c.slot in ('breakfast','food','food2') then not exists(
         select from jsonb_array_elements(case when jsonb_typeof(d.payload->'meals')='array'
           then d.payload->'meals' else '[]'::jsonb end) m where m->>'date'=c.period and m->>'meal_type'=case c.slot
             when 'breakfast' then 'breakfast' when 'food' then 'lunch' else 'dinner' end)
       when c.slot='reactivation' then c.seen <= at_time-interval '48 hours'
          and not exists(select from fitai_reminders.claims h where h.uid=c.uid and h.slot=c.slot and h.claimed_at>=c.seen)
       else true end
    union all
    select s.uid,s.chat,'workout_rest',extract(epoch from s.rest_due)::text
    from local_days s where s.plan->>'rest'='true' and s.rest_due between at_time-interval '90 seconds' and at_time
    union all
    select s.uid,s.chat,'fasting_open',extract(epoch from f.ends)::text
    from local_days s join public.fitai_diaries d on d.user_id=s.uid
    cross join lateral (select fitai_reminders.fast_end(d.payload) as ends) f
    where s.plan->>'fast'='true' and f.ends between greatest(s.since,at_time-interval '4 minutes') and at_time
  )
  select a.* from scheduled a where not exists(
    select from fitai_reminders.claims h where (h.uid,h.slot,h.period)=(a.uid,a.slot,a.period))
$$;

-- pg_net only carries a short-lived, single-use wake-up ticket. No token, diary or chat IDs.
create function fitai_reminders.wake(purpose text default 'dispatch') returns bigint
language plpgsql set search_path='' as $$
declare ticket uuid; target text;
begin
  delete from fitai_reminders.tickets where expires<=now();
  delete from fitai_reminders.claims where claimed_at<now()-interval '8 days' and slot<>'reactivation';
  if purpose='dispatch' and not exists(select from fitai_reminders.due(now())) then return null; end if;
  select endpoint into strict target from fitai_reminders.config;
  insert into fitai_reminders.tickets(purpose) values(purpose) returning id into ticket;
  return net.http_post(url:=target,body:=jsonb_build_object('ticket',ticket),timeout_milliseconds:=25000);
end $$;

-- PostgREST is used only as transport. This narrowly scoped server credential
-- grants no direct table access and is unrelated to the public Supabase key.
create function public.fitai_reminders(p_key text,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  u uuid; c bigint; settings jsonb; kind text; batch jsonb;
begin
  if not exists(select from fitai_reminders.config where digest=sha256(convert_to(p_key,'UTF8'))) then
    raise insufficient_privilege using message='Access denied';
  end if;
  if p_action='tick' then
    delete from fitai_reminders.tickets where id=(p_data->>'ticket')::uuid and expires>now() returning purpose into kind;
    if kind is null then return '{"invalid":true}'; end if;
    if kind<>'dispatch' then return jsonb_build_object('kind',kind); end if;
    -- Commit claims before calling Telegram. Two workers cannot claim a slot twice.
    with due as materialized (
      select * from fitai_reminders.due(now()) order by uid,slot limit 20
    ), taken as (
      insert into fitai_reminders.claims(uid,slot,period)
      select uid,slot,period from due on conflict do nothing returning uid,slot,period
    )
    select jsonb_agg(jsonb_build_object('chat',d.chat,'slot',d.slot)) into batch
    from due d join taken using(uid,slot,period);
    return jsonb_build_object('kind',kind,'items',coalesce(batch,'[]'::jsonb));
  end if;
  c:=(p_data->>'chat')::bigint;
  u:=(p_data->>'uid')::uuid;
  if p_action='stop' then
    delete from fitai_reminders.subscriptions where chat=c;
    return '{"ok":true}';
  elsif p_action='off' then
    delete from fitai_reminders.subscriptions where chat=c and uid=u;
    return '{"ok":true}';
  elsif p_action='session' then
    update fitai_reminders.subscriptions set seen=now() where uid=u and chat=c returning plan into settings;
    return jsonb_build_object('plan',settings);
  elsif p_action='rest' then
    update fitai_reminders.subscriptions set rest_due=to_timestamp((p_data->>'until')::double precision/1000)
      where uid=u and chat=c and plan->>'rest'='true';
    return jsonb_build_object('ok',found);
  elsif p_action='enable' or p_action='save' then
    settings:=p_data->'plan';
    if not exists(select from pg_timezone_names where name=settings->>'zone') then
      return '{"invalid":true}';
    end if;
    if p_action='enable' then
      insert into fitai_reminders.subscriptions(uid,chat,plan) values(u,c,settings)
      on conflict do nothing;
    end if;
    update fitai_reminders.subscriptions set plan=settings, since=now(), seen=now(),
       rest_due=case when settings->>'rest'='true' then rest_due else null end
    where uid=u and chat=c;
    if not found then return '{"conflict":true}'; end if;
    return jsonb_build_object('plan',settings);
  end if;
  raise exception 'Unsupported action';
end $$;
revoke all on function public.fitai_reminders(text,text,jsonb) from public,authenticated,anon;
grant execute on function public.fitai_reminders(text,text,jsonb) to anon;
revoke all on all functions in schema fitai_reminders from public,anon,authenticated;
notify pgrst,'reload schema';
