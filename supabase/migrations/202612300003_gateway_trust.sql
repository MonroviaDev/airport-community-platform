begin;
create table gateway_private.trust_access(
 person uuid primary key references auth.users on delete cascade,
 reviewer boolean not null default false,
 submitter boolean not null default false
);
alter table gateway_private.trust_access enable row level security;
revoke all on gateway_private.trust_access from public,anon,authenticated;
create or replace function public.gateway_intake_enabled() returns boolean language sql stable security definer
 set search_path='' as $$ select exists(select 1 from gateway_private.trust_access where person=auth.uid() and submitter)
 and exists(select 1 from gateway_private.intake) $$;

create function public.gateway_reviewable(object_path text) returns boolean language sql stable security definer
 set search_path='' as $$
 select exists(select 1 from gateway_private.trust_access where person=auth.uid() and reviewer)
 and exists(select 1 from gateway_private.docs where path=object_path and person<>auth.uid() and state='pending')
$$;
revoke all on function public.gateway_reviewable(text) from public;
grant execute on function public.gateway_reviewable(text) to authenticated,anon;
alter policy gateway_no_read on storage.objects using(case when bucket_id='gateway-evidence' then public.gateway_reviewable(name) else true end);
create policy gateway_reviewer_read on storage.objects for select to authenticated using(bucket_id='gateway-evidence' and public.gateway_reviewable(name));

create function public.gateway_review_queue() returns jsonb language sql stable security definer set search_path='' as $$
 select case when exists(select 1 from gateway_private.trust_access where person=auth.uid() and reviewer)
 then coalesce((select jsonb_agg(jsonb_build_object('id',d.id,'kind',d.kind,'path',d.path,'name',coalesce(nullif(p.display_name,''),'Member '||left(d.person::text,6)),'submitted',d.submitted) order by d.submitted)
 from gateway_private.docs d left join public.member_profiles p on p.user_id=d.person
 where d.state='pending' and d.person<>auth.uid()),'[]'::jsonb) end
$$;
create function public.gateway_decide(doc_id uuid, decision text, expiry date) returns void language plpgsql security definer set search_path='' as $$
begin
 if decision is null or decision not in ('approved','rejected') or not exists(
 select 1 from gateway_private.docs where id=doc_id and state='pending' and public.gateway_reviewable(path))
 then raise exception 'This review is unavailable'; end if;
 perform gateway_private.review(doc_id,decision,case when decision='approved' then expiry end,auth.uid()::text);
 perform gateway_private.check_expiry();
end $$;
revoke all on function public.gateway_review_queue(), public.gateway_decide(uuid,text,date) from public,anon;
grant execute on function public.gateway_review_queue(), public.gateway_decide(uuid,text,date) to authenticated;
commit;
