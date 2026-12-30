-- No access to these records via table endpoints. Only scoped RPCs below.
create schema gateway_private;
revoke all on schema gateway_private from public, anon, authenticated;

create table gateway_private.pools (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users on delete cascade,
 pickup text not null check(pickup in ('Newnan','Stockbridge','McDonough','Jonesboro','Cumming','Hiram','Snellville','Hamilton Mill','Panola Rd','Hickory Grove','Town Center/Big Shanty','Douglas MMTC','Hewatt Rd','Powder Springs','West Douglas','Dacula')),
 destination text not null check(destination in ('Domestic Terminal','International Terminal','Delta TechOps','Delta G.O.','North Cargo Area','South Cargo Area','Rental Car Center','Other Airport Area')),
 days text[] not null check(cardinality(days) between 1 and 7 and days <@ array['mon','tue','wed','thu','fri','sat','sun']),
 arrive time not null, depart time not null, capacity int not null check(capacity between 5 and 15),
 created timestamptz default now(), closed boolean not null default false,
 check(arrive<>depart)
);
create table gateway_private.members (
 id uuid primary key default gen_random_uuid(),
 pool uuid references gateway_private.pools on delete cascade not null,
 person uuid references auth.users on delete cascade not null,
 status text not null check(status in ('pending','accepted')),
 unique(pool,person)
);
create table gateway_private.posts (
 id uuid primary key default gen_random_uuid(), pool uuid references gateway_private.pools on delete cascade not null,
 author uuid references auth.users on delete cascade not null, body text not null check(length(trim(body)) between 1 and 500),
 created timestamptz default now()
);
alter table gateway_private.posts enable row level security;
create table gateway_private.docs (
 id uuid primary key default gen_random_uuid(),
 person uuid not null references auth.users on delete cascade,
 kind text not null check(kind in ('id','license','insurance')),
 path text not null unique,
 submitted timestamptz not null default now(),
 state text not null default 'pending' check(state in ('pending','approved','rejected','replaced','revoked')),
 expires date, reviewed timestamptz, reviewer text,
 check(state<>'approved' or (expires is not null and reviewed is not null and reviewer is not null))
);
create unique index one_review on gateway_private.docs(person,kind,state) where state in ('pending','approved');
create table gateway_private.trips (
 id uuid primary key default gen_random_uuid(),
 driver uuid not null references auth.users on delete cascade,
 rider uuid references auth.users on delete cascade,
 created timestamptz not null default now(),
 driver_done boolean not null default false, rider_done boolean not null default false,
 cancelled boolean not null default false, check(driver<>rider)
);
create table gateway_private.stars (
 trip uuid references gateway_private.trips on delete cascade not null,
 author uuid references auth.users on delete cascade not null,
 recipient uuid references auth.users on delete cascade not null,
 stars int not null check(stars between 1 and 5),
 primary key(trip,author), check(author<>recipient)
);
create table gateway_private.alerts(
 doc uuid references gateway_private.docs on delete cascade,
 threshold int not null, created timestamptz default now(),
 primary key(doc,threshold)
);
alter table gateway_private.pools enable row level security;
alter table gateway_private.members enable row level security;
alter table gateway_private.docs enable row level security;
alter table gateway_private.trips enable row level security;
alter table gateway_private.stars enable row level security;
alter table gateway_private.alerts enable row level security;
revoke all on all tables in schema gateway_private from public,anon,authenticated;

create function gateway_private.today() returns date language sql stable set search_path='' as $$
 select (now() at time zone 'America/New_York')::date
$$;

create function gateway_private.eligible(u uuid,driving boolean) returns boolean
language sql stable set search_path='' as $$
 select count(distinct kind)=case when driving then 3 else 1 end
 from gateway_private.docs where person=u and state='approved'
 and expires>=gateway_private.today() and (driving or kind='id')
$$;

-- Run from the administrative console only, never from a browser role.
create function gateway_private.review(document_id uuid, decision text, expiry date, reviewer_name text)
returns void language plpgsql set search_path=gateway_private,pg_temp as $$
declare d docs;
begin
 select * into strict d from docs where id=document_id for update;
 if reviewer_name is null or length(trim(reviewer_name))=0 or not
 ((d.state='pending' and decision in ('approved','rejected')) or (d.state='approved' and decision='revoked'))
 then raise exception 'Invalid review'; end if;
 if decision='approved' then
  if expiry is null or expiry<today() then raise exception 'Check expiration date'; end if;
  update docs set state='replaced' where person=d.person and kind=d.kind and state='approved';
 end if;
 update docs set state=decision, expires=expiry, reviewed=now(), reviewer=reviewer_name where id=document_id;
end $$;

create function gateway_private.check_expiry() returns void language sql set search_path=gateway_private,pg_temp as $$
 insert into alerts(doc,threshold)
 select id,case when expires<today() then -1 when expires=today() then 0
 when expires<=today()+1 then 1 when expires<=today()+7 then 7 else 30 end
 from docs where state='approved' and expires<=today()+30 on conflict do nothing
$$;

create function public.gateway_rides(op text, args jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path=gateway_private,pg_temp as $$
declare
 u uuid:=auth.uid(); g pools; t trips; m members; target uuid:=(args->>'id')::uuid;
begin
 if u is null then raise exception 'Sign in first'; end if;
 if op='create' then
  insert into pools(owner_id,pickup,destination,days,arrive,depart,capacity)
  values(u,args->>'pickup',args->>'destination',array(select distinct jsonb_array_elements_text(args->'days')),
   (args->>'arrive')::time,(args->>'depart')::time,(args->>'capacity')::int) returning * into g;
  insert into members(pool,person,status) values(g.id,u,'accepted');
 elsif op in ('join','leave','approve','remove','close') then
  select * into g from pools where id=target and not closed for update;
  if not found then raise exception 'Group unavailable'; end if;
  if op='join' and u<>g.owner_id then
   insert into members(pool,person,status) values(g.id,u,'pending');
  elsif op='leave' and u<>g.owner_id then
   delete from members where pool=g.id and person=u;
  elsif op='close' and u=g.owner_id then
   update pools set closed=true where id=g.id;
  elsif op in ('approve','remove') and u=g.owner_id then
   select * into strict m from members where pool=g.id and person<>u and id=(args->>'member')::uuid;
   if op='remove' then delete from members where id=m.id;
   else
    if (select count(*) from members where pool=g.id and status='accepted')>=g.capacity then raise exception 'Group full'; end if;
    update members set status='accepted' where id=m.id;
   end if;
  else raise exception 'Not permitted'; end if;
 elsif op='post' then
  perform 1 from pools p join members x on x.pool=p.id where p.id=target and x.person=u and x.status='accepted' and not p.closed for update of p;
  if not found then raise exception 'Members only'; end if;
  insert into posts(pool,author,body) values(target,u,args->>'body');
 elsif op='invite' then
  if not eligible(u,true) then raise exception 'Current ID, license and insurance approvals required'; end if;
  insert into trips(driver) values(u);
 elsif op in ('pair','complete','cancel','rate') then
  select * into t from trips where id=target and not cancelled for update;
  if not found then raise exception 'Trip unavailable'; end if;
  if op='pair' then
   if u=t.driver or t.rider is not null or t.created<now()-interval '24 hours' or not eligible(t.driver,true) or not eligible(u,false)
   then raise exception 'Invitation unavailable or verification expired'; end if;
   update trips set rider=u where id=t.id;
  elsif u is distinct from t.rider and u<>t.driver then raise exception 'Not a participant';
  elsif op='cancel' and not (t.driver_done and t.rider_done) then
   update trips set cancelled=true where id=t.id;
  elsif op='complete' and t.rider is not null and eligible(t.driver,true) and eligible(t.rider,false) then
   update trips set driver_done=driver_done or driver=u,rider_done=rider_done or rider=u where id=t.id;
  elsif op='rate' and t.driver_done and t.rider_done then
   insert into stars(trip,author,recipient,stars) values(t.id,u,case when t.driver=u then t.rider else t.driver end,(args->>'stars')::int);
  else raise exception 'Both members must be approved and confirm the ride before rating'; end if;
 elsif op is distinct from 'read' then raise exception 'Unknown operation';
 end if;

 return jsonb_build_object(
 'pools',coalesce((select jsonb_agg(jsonb_build_object(
 'id',p.id,'pickup',p.pickup,'destination',p.destination,'days',p.days,'capacity',p.capacity,
 'arrive',to_char(p.arrive,'HH24:MI'),'depart',to_char(p.depart,'HH24:MI'),
 'mine',p.owner_id=u,'status',me.status,
 'count',(select count(*) from members a where a.pool=p.id and a.status='accepted'),
 'posts',case when me.status='accepted' then (select jsonb_agg(q) from
 (select coalesce(pro.display_name,'Group member') as name,msg.body,msg.created from posts msg
 left join public.member_profiles pro on pro.user_id=msg.author where msg.pool=p.id order by msg.created desc limit 20) q) end,
 'members',case when p.owner_id=u or me.status='accepted' then
 (select jsonb_agg(jsonb_build_object('id',a.id,'name',coalesce(nullif(mp.display_name,''),'Member '||left(a.id::text,5)),
 'status',a.status,'owner',a.person=p.owner_id)) from members a left join public.member_profiles mp on mp.user_id=a.person
 where a.pool=p.id and (a.status='accepted' or p.owner_id=u)) end
 ) order by p.created desc) from pools p left join members me on me.pool=p.id and me.person=u where not p.closed),'[]'),
 'docs',coalesce((select jsonb_agg(jsonb_build_object('kind',d.kind,'state',d.state,'expires',d.expires,
 'remaining',d.expires-today()) order by d.submitted desc) from docs d where d.person=u and state<>'replaced'),'[]'),
 'rider',eligible(u,false),'driver',eligible(u,true),
 'trips',coalesce((select jsonb_agg(jsonb_build_object(
 'id',r.id,'date',r.created,'driving',r.driver=u,'paired',r.rider is not null,
 'valid',eligible(r.driver,true) and (case when r.rider is null then r.created>now()-interval '24 hours' else eligible(r.rider,false) end),
 'partner',coalesce(mp.display_name,'Coworker'),
 'partnerScore',(select round(avg(stars),1) from stars s where s.recipient=case when r.driver=u then r.rider else r.driver end
 and exists(select 1 from stars other where other.trip=s.trip and other.author=s.recipient) having count(*)>=3),
 'confirmed',case when r.driver=u then r.driver_done else r.rider_done end,
 'complete',r.driver_done and r.rider_done,
 'rated',exists(select 1 from stars s where s.trip=r.id and s.author=u)
 ) order by r.created desc) from trips r left join public.member_profiles mp on mp.user_id=case when r.driver=u then r.rider else r.driver end
 where (r.driver=u or r.rider=u) and not r.cancelled),'[]'),
 'score',(select round(avg(stars),1) from stars s where s.recipient=u and exists(select 1 from stars other where other.trip=s.trip and other.author=u))
 );
end $$;
revoke all on function public.gateway_rides(text,jsonb) from public,anon;
grant execute on function public.gateway_rides(text,jsonb) to authenticated;
revoke all on all functions in schema gateway_private from public,anon,authenticated;


create function public.gateway_renewal_due() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from gateway_private.docs where person=auth.uid() and state='approved' and expires<=gateway_private.today()+30)
$$;
revoke all on function public.gateway_renewal_due() from public,anon;
grant execute on function public.gateway_renewal_due() to authenticated;
