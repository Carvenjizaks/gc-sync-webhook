-- Only a receipt for each of three fictional registrations. No CRM or subscriber data.
create table public.ff_qa_receipts_7b2834d (
  tag_id text primary key check (tag_id in ('6b34e2b9035ecad960db84e0','6b34e2d5c70ed2fbae0e6803','6b34e2e9035ecad960db8503')),
  workspace_revision bigint not null,
  accepted_at timestamptz not null default now()
);
alter table public.ff_qa_receipts_7b2834d enable row level security;
revoke all on public.ff_qa_receipts_7b2834d from public, anon, authenticated;
grant insert(tag_id, workspace_revision), select(tag_id) on public.ff_qa_receipts_7b2834d to anon;
-- The isolated workspace SELECT policy requires the existing server-only test header.
create policy qa_receipt_read on public.ff_qa_receipts_7b2834d for select to anon
using (exists(select 1 from public.ff_workspace_test where id=1));
create policy qa_receipt_write on public.ff_qa_receipts_7b2834d for insert to anon
with check (exists(select 1 from public.ff_workspace_test w where w.id=1 and w.revision=workspace_revision));

create function public.ff_receive_7b2834d(p_tag text, p_revision bigint)
returns text language plpgsql security invoker set search_path='' as $$
declare
  person jsonb;
  workspace jsonb;
  target_email text;
  event_id text;
  event_name text;
  grant_key text;
begin
  case p_tag
    when '6b34e2b9035ecad960db84e0' then target_email := 'ffqa.newsletter.7b2834d@example.invalid';
    when '6b34e2d5c70ed2fbae0e6803' then
      target_email := 'ffqa.tabletalk.7b2834d@example.invalid'; event_id := 'e1'; event_name := 'Table Talk for Men';
    when '6b34e2e9035ecad960db8503' then
      target_email := 'ffqa.marriage.7b2834d@example.invalid'; event_id := 'e2'; event_name := 'Couples Connect';
    else return 'excluded';
  end case;
  select w.payload::jsonb->'state' into workspace from public.ff_workspace_test w
    where w.id=1 and w.revision=p_revision for share;
  if workspace is null then return 'stale'; end if;
  select p into strict person from jsonb_array_elements(workspace->'people') p
    where p->>'email'=target_email;
  if (person->'consent') is distinct from to_jsonb(event_id is null) then return 'excluded'; end if;
  if event_id is not null then
    select json_build_array(e->>'id',e->>'name',e->>'date',e->>'start')::text into strict grant_key
      from jsonb_array_elements(workspace->'events') e where e->>'id'=event_id and e->>'name'=event_name;
    if person#>>'{eventPermissions,email}' is distinct from target_email
       or person#>'{eventPermissions,suppressed}' is distinct from 'false'::jsonb
       or person#>'{eventPermissions,keys}' is distinct from jsonb_build_array(replace(grant_key, ', ', ','))
       then return 'excluded'; end if;
  end if;
  insert into public.ff_qa_receipts_7b2834d(tag_id,workspace_revision)
    values(p_tag,p_revision) on conflict(tag_id) do nothing;
  if found then return 'accepted'; end if;
  return 'duplicate';
exception when no_data_found or too_many_rows then return 'excluded';
end $$;
revoke all on function public.ff_receive_7b2834d(text,bigint) from public, anon, authenticated;
grant execute on function public.ff_receive_7b2834d(text,bigint) to anon;

