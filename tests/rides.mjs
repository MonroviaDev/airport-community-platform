import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PGlite();
await db.exec(`
create role anon;create role authenticated;
create schema auth;create schema storage;
create table storage.objects(bucket_id text,name text, owner_id text);
alter table storage.objects enable row level security;
grant usage on schema storage,auth to authenticated,anon;
grant all on storage.objects to authenticated,anon;
create table storage.buckets(id text,name text,public boolean,file_size_limit int,allowed_mime_types text[]);
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
create table auth.users(id uuid primary key);
create table public.member_profiles(user_id uuid primary key,display_name text);
`);
const dir = "supabase/migrations/";
for (const name of readdirSync(dir)
  .filter((n) => n.includes("gateway_"))
  .sort())
  await db.exec(readFileSync(dir + name, "utf8"));
const [a, b, c] = [
  crypto.randomUUID(),
  crypto.randomUUID(),
  crypto.randomUUID(),
];
for (const id of [a, b, c])
  await db.query("insert into auth.users values ($1)", [id]);
async function as(id) {
  await db.exec(
    "reset role; set test.uid='" + id + "'; set role authenticated",
  );
}
async function call(op, args = {}) {
  return (
    await db.query("select public.gateway_rides($1,$2) as result", [
      op,
      JSON.stringify(args),
    ])
  ).rows[0].result;
}
await db.exec("set role anon");
await assert.rejects(call("read"), /permission denied/);
await as(a);
await assert.rejects(
  db.exec("select * from gateway_private.docs"),
  /permission denied/,
);
const data = await call("create", {
  pickup: "Newnan",
  destination: "Domestic Terminal",
  arrive: "03:45",
  depart: "12:00",
  days: ["mon", "wed"],
  capacity: 5,
});
const id = data.pools[0].id;
await as(b);
const joining = await call("join", { id });
assert.equal(joining.pools[0].status, "pending");
await assert.rejects(call("join", { id }), /duplicate/);
await assert.rejects(call("close", { id }), /permitted/);
await as(c);
assert.equal((await call("read")).pools[0].members, null);
await as(a);
const member = (await call("read")).pools[0].members.find((m) => !m.owner).id;
assert.equal((await call("approve", { id, member })).pools[0].count, 2);
await assert.rejects(call("invite"), /approvals/);
const path = a + "/id/" + crypto.randomUUID() + ".jpg";
const insert = () =>
  db.query("insert into storage.objects values ('gateway-evidence',$1,$2)", [
    path,
    a,
  ]);
await assert.rejects(insert(), /row-level/);
await db.exec(
  "reset role; insert into gateway_private.intake values(true);insert into gateway_private.trust_access values ('" +
    a +
    "',true,true),('" +
    c +
    "',true,false)",
);
await as(b);
await assert.rejects(insert(), /row-level/);
await as(a);
await insert();
await db.query("select public.gateway_submit_doc('id',$1)", [path]);
assert.equal((await db.query("select * from storage.objects")).rows.length, 0);
await assert.rejects(call("invite"), /approvals/);
const queue = async () =>
  (await db.query("select public.gateway_review_queue() q")).rows[0].q;
assert.deepEqual(await queue(), []);
await as(c);
const pending = (await queue())[0];
assert.equal((await db.query("select * from storage.objects")).rows.length, 1);
const decide = () =>
  db.query("select public.gateway_decide($1,'approved',current_date+7)", [
    pending.id,
  ]);
await as(a);
await assert.rejects(decide(), /unavailable/);
await as(b);
assert.equal(await queue(), null);
await assert.rejects(decide(), /unavailable/);
await as(c);
await decide();
await assert.rejects(decide(), /unavailable/);
assert.equal((await db.query("select * from storage.objects")).rows.length, 0);
await db.exec("reset role");
for (const [person, kind] of [
  [a, "license"],
  [a, "insurance"],
  [b, "id"],
]) {
  await db.query(
    "insert into gateway_private.docs(person,kind,path) values ($1,$2,$3)",
    [person, kind, crypto.randomUUID()],
  );
}
await db.exec(
  "select gateway_private.review(id,'approved',gateway_private.today()+7,'test') from gateway_private.docs where state='pending';select gateway_private.check_expiry();select gateway_private.check_expiry()",
);
assert.equal(
  (await db.query("select count(*)::int n from gateway_private.alerts")).rows[0]
    .n,
  4,
);
await as(a);
const ride = { id: (await call("invite")).trips[0].id };
await assert.rejects(call("pair", ride));
await as(b);
await call("pair", ride);
await call("complete", ride);
await assert.rejects(call("rate", { ...ride, stars: 5 }));
await as(c);
await assert.rejects(call("complete", ride));
await as(a);
await call("complete", ride);
await call("rate", { ...ride, stars: 4 });
await assert.rejects(call("rate", { ...ride, stars: 5 }), /duplicate/);
await as(b);
assert.equal((await call("read")).score, null);
assert.equal((await call("rate", { ...ride, stars: 5 })).score, 4);
await db.exec(
  "reset role;update gateway_private.docs set expires=gateway_private.today()-1 where kind='insurance'",
);
await as(a);
await assert.rejects(call("invite"), /approvals/);
assert.equal((await call("read")).score, 5);
await db.close();
console.log(
  "PASS: group privacy, approval, upload isolation, expiry, reciprocal ratings",
);
