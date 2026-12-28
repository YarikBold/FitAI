-- Private, single-owner link. No changes to fitai_diaries, its versions or its grants.
create schema fitai_sport;
revoke all on schema fitai_sport from public,anon,authenticated;
create table fitai_sport.link (
 singleton boolean primary key default true check(singleton),
 uid uuid not null references auth.users(id),
 athlete text not null,
 fit_digest bytea not null,
 ag_digest bytea not null
);
create table fitai_sport.states (
 version bigint primary key,
 body jsonb not null,
 saved_at timestamptz not null default now()
);
create table fitai_sport.access (
 digest bytea primary key,
 purpose text not null check(purpose in ('login','session')),
 expires timestamptz not null
);
create table fitai_sport.workouts (
 id text primary key,
 item jsonb not null
);
revoke all on all tables in schema fitai_sport from public,anon,authenticated;
create function public.fitai_sport(p_key text,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 binding fitai_sport.link;
 v bigint;
 doc jsonb;
 token text;
 token_hash bytea;
begin
 select * into strict binding from fitai_sport.link;
 if p_action in ('feed','issue') then
   if binding.fit_digest is distinct from sha256(convert_to(p_key,'UTF8')) then
     raise insufficient_privilege using message='Access denied';
   end if;
   if binding.uid::text is distinct from p_data->>'uid' then return '{"linked":false}'; end if;
   if p_action='feed' then
     return jsonb_build_object('linked',true,'athlete',binding.athlete,'logs',
       coalesce((select jsonb_agg(item order by item->>'date' desc,id) from fitai_sport.workouts),'[]'::jsonb));
   end if;
   delete from fitai_sport.access where expires<=now();
   token:=encode(extensions.gen_random_bytes(32),'hex');
   insert into fitai_sport.access values(sha256(convert_to(token,'UTF8')),'login',now()+interval '90 seconds');
   return jsonb_build_object('linked',true,'ticket',token);
 end if;
 if binding.ag_digest is distinct from sha256(convert_to(p_key,'UTF8')) then
   raise insufficient_privilege using message='Access denied';
 end if;
 token_hash:=sha256(convert_to(p_data->>'token','UTF8'));
 if p_action='exchange' then
   delete from fitai_sport.access where digest=token_hash and purpose='login' and expires>now();
   if not found then return '{"denied":true}'; end if;
   token:=encode(extensions.gen_random_bytes(32),'hex');
   insert into fitai_sport.access values(sha256(convert_to(token,'UTF8')),'session',now()+interval '30 days');
   return jsonb_build_object('token',token);
 elsif p_action='logout' then
   delete from fitai_sport.access where digest=token_hash and purpose='session';
   return '{"ok":true}';
 end if;
 if p_action <> 'seed' and not exists(select from fitai_sport.access where digest=token_hash and purpose='session' and expires>now()) then
   return '{"denied":true}';
 end if;
 if p_action='load' then
   return (select jsonb_build_object('version',version,'body',body) from fitai_sport.states order by version desc limit 1);
 end if;
 if p_action not in ('seed','save') or p_action is null then raise exception 'Unsupported action';end if;
 perform pg_advisory_xact_lock(631149083);
 select coalesce(max(version),0) into v from fitai_sport.states;
 if (p_action='seed' and v<>0) or (p_action='save' and v=0) or v is distinct from (p_data->>'version')::bigint then
   return '{"conflict":true}';
 end if;
 doc:=p_data->'body';
 if jsonb_typeof(doc->'workoutLogs') is distinct from 'array' or jsonb_typeof(doc->'workoutSets') is distinct from 'array'
   or exists(select from jsonb_array_elements(doc->'workoutLogs') l where l->>'user_id' is distinct from binding.athlete
       or nullif(l->>'id','') is null or length(l->>'id')>160) then raise exception 'Invalid snapshot'; end if;
 insert into fitai_sport.states(version,body) values(v+1,doc);
 -- Only explicit fields cross into FitAI. Editing a session updates the existing entry.
 -- Removing a session in the source never deletes the FitAI copy.
 insert into fitai_sport.workouts(id,item)
 select l->>'id',jsonb_strip_nulls(jsonb_build_object(
   'id',l->>'id','user_id',binding.athlete,'completed',true,'date',left(l->>'date',10),
   'session_type',l->>'session_type','display_title',nullif(l->>'display_title',''),
   'plan_name',l->>'plan_name','total_duration_minutes',l->'total_duration_minutes',
   'calories_burned',l->'calories_burned','set_count',coalesce(s.n,0),'tonnage',round(s.kg,1)))
 from jsonb_array_elements(doc->'workoutLogs') l
 cross join lateral (select count(*) as n, sum(case when coalesce(x->>'is_assisted','false')='true'
    or coalesce(x->>'is_timed','false')='true' then 0
    when x->>'weight' ~ '^[0-9]{1,5}(\.[0-9]+)?$' and x->>'reps' ~ '^[0-9]{1,5}$'
      then (x->>'weight')::numeric*(x->>'reps')::numeric else 0 end) as kg
   from jsonb_array_elements(doc->'workoutSets') x where x->>'log_id'=l->>'id') s
 where l->'completed'='true'::jsonb and left(l->>'date',10) ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
 on conflict(id) do update set item=excluded.item where fitai_sport.workouts.item is distinct from excluded.item;
 return jsonb_build_object('version',v+1);
end $$;
revoke all on function public.fitai_sport(text,text,jsonb) from public,authenticated,anon;
grant execute on function public.fitai_sport(text,text,jsonb) to anon;
notify pgrst,'reload schema';
