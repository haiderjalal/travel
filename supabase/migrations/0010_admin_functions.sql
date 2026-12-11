-- Admin checks and audit writes called through Supabase RPC with the service-role
-- key. Only the service role may execute these, so a signed-in user cannot grant
-- themselves a role or write audit entries directly.

create function public.user_has_role(p_user_id uuid, p_role text)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles ur
    where ur.user_id = p_user_id
      and ur.role = p_role
  );
$$;

create function public.record_admin_audit(
  p_actor_id uuid,
  p_action text,
  p_target_type text,
  p_target_id text,
  p_metadata jsonb
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  insert into public.admin_audit_logs (actor_id, action, target_type, target_id, metadata)
  values (p_actor_id, p_action, p_target_type, p_target_id, coalesce(p_metadata, '{}'::jsonb))
  returning id;
$$;

revoke execute on function public.user_has_role(uuid, text) from public, anon, authenticated;
revoke execute on function public.record_admin_audit(uuid, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.user_has_role(uuid, text) to service_role;
grant execute on function public.record_admin_audit(uuid, text, text, text, jsonb) to service_role;
