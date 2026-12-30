-- Run once in Supabase SQL Editor. Set the password separately, see README.
create schema if not exists countdown_private;
revoke all on schema countdown_private from public,anon,authenticated;
create table countdown_private.admin(password text not null);
create table countdown_private.rooms(
 id uuid primary key, secret uuid not null, settings jsonb not null,
 expires timestamptz not null, command jsonb);
create table countdown_private.media(
 room uuid references countdown_private.rooms on delete cascade,
 id uuid primary key, device uuid not null, info jsonb not null, payload text,
 created timestamptz default clock_timestamp());
create index on countdown_private.media(room,created);
create function public.party(op text,r uuid,k text,p jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,countdown_private as $$
declare
 a rooms%rowtype;
 host boolean; shared boolean; settings_in jsonb:=p->'cfg'; expiry timestamptz;
 kind text:=p->>'kind'; body text:=coalesce(p->>'url',''); size int:=ceil(length(body)*0.75);
 cap int; entries jsonb:='[]'; metadata jsonb;
begin
 if op in ('create','save') then
 if settings_in is null or length(settings_in::text)>4000 or coalesce(settings_in->>'days','') not in ('1','2','7','30') or settings_in->>'end' is null then raise exception 'Invalid settings';end if;
 expiry:=to_timestamp((settings_in->>'end')::double precision/1000)+(settings_in->>'days')::int*interval '24 hours';
 if expiry<=now() then raise exception 'Choose a future expiration';end if;
 end if;
 if op='create' then
 if not exists(select from admin where password=p->>'code' and length(password)>=16) then raise exception 'Invalid creation password';end if;
 insert into rooms values(r,k::uuid,settings_in,expiry,null);return 'true';
 end if;
 select * into a from rooms where id=r and expires>now() for update;
 if not found then if op='read' then return 'null';end if;raise exception 'Room unavailable';end if;
 host:=coalesce(k=a.secret::text,false);
 if not host and coalesce(k,'')<>'' then raise exception 'Invalid host link';end if;
 shared:=coalesce((a.settings->>'album')::boolean,false) and to_timestamp((a.settings->>'end')::double precision/1000)<=now();
 if op='read' then
 select coalesce(jsonb_agg(info order by created),'[]') into entries from media where room=r and (host or shared and info->>'kind'='photo');
 return jsonb_build_object('cfg',a.settings,'items',entries,'command',case when host then a.command end);
 elsif op='media' then
 return (select to_jsonb(payload) from media where room=r and id=(p->>'id')::uuid and (host or shared and info->>'kind'='photo'));
 elsif op='add' then
 if kind is null or kind not in ('photo','song','note') or size>10500000 or
 (kind='photo' and body !~ '^data:image/jpeg;base64,/9j/') or
 (kind='song' and body !~ '^data:audio/[a-zA-Z0-9.+_-]+;base64,') or
 (kind='note' and body<>'') then raise exception 'Unsupported file or file too large';end if;
 cap:=case kind when 'photo' then (a.settings->>'photos')::int when 'song' then (a.settings->>'songs')::int else 20 end;
 if not host and (select count(*) from media where room=r and device=(p->>'device')::uuid and info->>'kind'=kind)>=cap then raise exception 'Guest limit reached';end if;
 if (select coalesce(sum((info->>'bytes')::int),0)+size>104857600 or count(*)>=500 from media where room=r) then raise exception 'Room full';end if;
 metadata:=jsonb_build_object('id',(p->>'id')::uuid,'kind',kind,'bytes',size,'date',left(coalesce(p->>'date',''),7),'name',left(p->>'name',32),'caption',left(p->>'caption',65),'note',left(p->>'note',100));
 insert into media(room,id,device,info,payload) values(r,(p->>'id')::uuid,(p->>'device')::uuid,metadata,body);
 elsif not host then raise exception 'Host access required';
 elsif op='command' then update rooms set command=jsonb_build_object('id',gen_random_uuid(),'cmd',p->>'cmd') where id=r;
 elsif op='save' then update rooms set settings=settings_in,expires=expiry where id=r;
 elsif op='remove' then delete from media where room=r and id=(p->>'id')::uuid;
 else raise exception 'Invalid action';end if;
 return 'true';
end $$;
revoke all on function public.party(text,uuid,text,jsonb) from public;
grant execute on function public.party(text,uuid,text,jsonb) to anon;
-- Cleanup
create extension if not exists pg_cron;
select cron.schedule('countdown-cleanup','*/15 * * * *',$job$delete from countdown_private.rooms where expires<=now()$job$);
