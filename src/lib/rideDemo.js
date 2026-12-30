import { PGlite } from "@electric-sql/pglite";
import schema from "../../supabase/migrations/202612300001_gateway_rides.sql?raw";
let connection;
const users = ["Avery D.", "Jordan R.", "Casey T."];
async function initialize() {
  const db = new PGlite();
  await db.exec(
    `
 create role anon; create role authenticated;
 create schema auth;
 create function auth.uid() returns uuid language sql as $$select current_setting('demo.uid')::uuid$$;
 create table auth.users(id uuid primary key);
 create table public.member_profiles(user_id uuid primary key,display_name text);
 ` + schema,
  );
  const ids = users.map(() => crypto.randomUUID());
  for (const [i, id] of ids.entries()) {
    await db.query("insert into auth.users values ($1)", [id]);
    await db.query("insert into public.member_profiles values ($1,$2)", [
      id,
      users[i],
    ]);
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
  return { db, ids };
}
export async function simulate(index, op, args) {
  connection ??= initialize();
  const { db, ids } = await connection;
  return db.transaction(async (tx) => {
    await tx.query("select set_config('demo.uid',$1,true)", [ids[index]]);
    await tx.exec("set local role authenticated");
    return (
      await tx.query("select public.gateway_rides($1,$2) result", [
        op,
        JSON.stringify(args),
      ])
    ).rows[0].result;
  });
}
