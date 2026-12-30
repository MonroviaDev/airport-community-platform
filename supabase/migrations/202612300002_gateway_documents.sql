-- Closed by default. An administrator must enable intake after testing storage policies.
create table gateway_private.intake (
 enabled boolean primary key check(enabled)
);
alter table gateway_private.intake enable row level security;
revoke all on gateway_private.intake from public,anon,authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('gateway-evidence','gateway-evidence',false,5242880,array['image/jpeg']);
create function public.gateway_intake_enabled() returns boolean language sql stable security definer
 set search_path='' as $$ select auth.uid() is not null and exists(select 1 from gateway_private.intake) $$;
revoke all on function public.gateway_intake_enabled() from public,anon;
grant execute on function public.gateway_intake_enabled() to authenticated;
create policy gateway_no_read on storage.objects as restrictive for select to authenticated,anon using (bucket_id<>'gateway-evidence');
create policy gateway_no_change on storage.objects as restrictive for update to authenticated,anon using(bucket_id<>'gateway-evidence') with check(bucket_id<>'gateway-evidence');
create policy gateway_no_delete on storage.objects as restrictive for delete to authenticated,anon using(bucket_id<>'gateway-evidence');
create policy gateway_no_guest on storage.objects as restrictive for insert to anon with check(bucket_id<>'gateway-evidence');
create policy gateway_private_path on storage.objects as restrictive for insert to authenticated with check(
 bucket_id<>'gateway-evidence' or (public.gateway_intake_enabled() and name ~ ('^'||auth.uid()::text||'/(id|license|insurance)/[a-f0-9-]{36}[.]jpg$')));
create policy gateway_submit on storage.objects for insert to authenticated with check(bucket_id='gateway-evidence');

create function public.gateway_submit_doc(kind_name text, object_path text) returns void
 language plpgsql security definer set search_path='' as $$
begin
 if not public.gateway_intake_enabled() or kind_name not in ('id','license','insurance')
 or split_part(object_path,'/',1)<>auth.uid()::text or split_part(object_path,'/',2)<>kind_name
 or not exists (select 1 from storage.objects where bucket_id='gateway-evidence' and name=object_path and owner_id=auth.uid()::text)
 then raise exception 'Upload unavailable'; end if;
 insert into gateway_private.docs(person,kind,path) values(auth.uid(),kind_name,object_path);
end $$;
revoke all on function public.gateway_submit_doc(text,text) from public,anon;
grant execute on function public.gateway_submit_doc(text,text) to authenticated;
-- Daily in-app alert history if Cron is installed. The UI and eligibility queries
-- also check Atlanta dates on every read, regardless of job availability.
do $$ begin
 if exists(select 1 from pg_extension where extname='pg_cron') then
 perform cron.schedule('gateway-document-notices','10 5 * * *','select gateway_private.check_expiry()');
 end if;
end $$;
