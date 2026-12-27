-- Test fixture only. Evaluate client compatibility and recovery before changing any live grants.
-- Requires calzen-stage1.sql. Optional owner writes are tested separately.
begin;
do $$
declare
  target text;
begin
  foreach target in array array['profiles','food_logs','fasting_sessions'] loop
    execute format('alter table public.%I enable row level security',target);
    execute format('revoke all on public.%I from public, anon, authenticated',target);
    execute format('grant select on public.%I to authenticated',target);
    -- A restrictive policy also constrains pre-existing permissive policies.
    execute format('create policy fitai_owner_guard on public.%I as restrictive for all
      to public using ((select fitai_private.confirmed_user_id())::text = user_id::text)
      with check ((select fitai_private.confirmed_user_id())::text = user_id::text)',target);
    execute format('create policy fitai_owner_read on public.%I for select
      to authenticated using ((select fitai_private.confirmed_user_id())::text = user_id::text)',target);
  end loop;
end $$;
commit;
