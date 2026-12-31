import { PGlite } from "@electric-sql/pglite";
import schema from "../../supabase/migrations/202612300001_gateway_rides.sql?raw";
import documents from "../../supabase/migrations/202612300002_gateway_documents.sql?raw";
import trust from "../../supabase/migrations/202612300003_gateway_trust.sql?raw";
const images = new Map();
export function demoImage(path) {
  return images.get(path);
}
let connection;
const users = ["Avery D.", "Jordan R.", "Casey T."];
async function initialize() {
  const db = new PGlite();
  await db.exec(
    `
 create role anon; create role authenticated;
 create schema auth; create schema storage;
 create table storage.objects(bucket_id text,name text,owner_id text);
 alter table storage.objects enable row level security;
 grant usage on schema storage,auth to authenticated,anon;
 grant all on storage.objects to authenticated,anon;
 create table storage.buckets(id text,name text,public boolean,file_size_limit int,allowed_mime_types text[]);
 create function auth.uid() returns uuid language sql as $$select current_setting('demo.uid')::uuid$$;
 create table auth.users(id uuid primary key);
 create table public.member_profiles(user_id uuid primary key,display_name text);
 ` +
      schema +
      documents +
      trust +
      `
 insert into gateway_private.intake values(true);
 create or replace function gateway_private.today() returns date language sql stable set search_path='' as $$
 select (now() at time zone 'America/New_York')::date+coalesce(nullif(current_setting('demo.days',true),''),'0')::int $$;`,
  );
  const ids = users.map(() => crypto.randomUUID());
  for (const [i, id] of ids.entries()) {
    await db.query("insert into auth.users values ($1)", [id]);
    await db.query("insert into public.member_profiles values ($1,$2)", [
      id,
      users[i],
    ]);
    await db.query(
      "insert into gateway_private.trust_access values($1,$2,true)",
      [id, i === 0],
    );
    for (const kind of i === 0
      ? ["id", "license", "insurance"]
      : i === 1
        ? ["id"]
        : []) {
      await db.query(
        "insert into gateway_private.docs(person,kind,path,state,expires,reviewed,reviewer) values($1,$2,$3,'approved',gateway_private.today()+7,now(),'Simulation')",
        [id, kind, crypto.randomUUID()],
      );
    }
  }
  return { db, ids, offset: 0 };
}
export async function simulate(index, op, args) {
  connection ??= initialize();
  const context = await connection;
  const { db, ids } = context;
  if (op === "clock") context.offset = args.offset;
  const uid = ids[index];
  return db.transaction(async (tx) => {
    await tx.query(
      "select set_config('demo.uid',$1,true),set_config('demo.days',$2,true)",
      [uid, String(context.offset)],
    );
    await tx.exec(
      "select gateway_private.check_expiry(); set local role authenticated",
    );
    if (op === "scan") {
      const path = uid + "/" + args.kind + "/" + crypto.randomUUID() + ".jpg";
      await tx.query(
        "insert into storage.objects values ('gateway-evidence',$1,$2)",
        [path, uid],
      );
      await tx.query("select public.gateway_submit_doc($1,$2)", [
        args.kind,
        path,
      ]);
      images.set(path, args.blob);
    }
    if (op === "decide") {
      await tx.query("select public.gateway_decide($1,$2,$3)", [
        args.doc_id,
        args.decision,
        args.expiry,
      ]);
      images.delete(args.path);
    }
    const local = ["clock", "scan", "decide"].includes(op);
    const row = (
      await tx.query(
        "select public.gateway_rides($1,$2) result, public.gateway_review_queue() queue, public.gateway_renewal_due() due",
        [local ? "read" : op, JSON.stringify(local ? {} : args)],
      )
    ).rows[0];
    return {
      ...row.result,
      queue: row.queue,
      due: row.due,
      offset: context.offset,
    };
  });
}
