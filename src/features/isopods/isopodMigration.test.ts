// @vitest-environment node
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, expect, it } from 'vitest'

const a = '00000000-0000-4000-8000-000000000001'
const b = '00000000-0000-4000-8000-000000000002'
let db: PGlite

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create schema auth;
    create role anon;
    create role authenticated;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid$$;
    grant usage on schema public,auth to authenticated;
    grant execute on function auth.uid() to authenticated;
    create function public.set_updated_at() returns trigger language plpgsql as $$begin new.updated_at = now(); return new; end;$$;
  `)
  await db.exec(
    readFileSync(
      'supabase/migrations/20261225031914_isopod_collection.sql',
      'utf8',
    ),
  )
  await db.query('insert into auth.users values ($1), ($2)', [a, b])
}, 30000)
afterAll(async () => {
  await db?.close()
})
async function asUser(id: string) {
  await db.exec('set role authenticated')
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id])
}
it('enforces owner-only reads, same-owner event relationships, measurement constraints, and archival', async () => {
  await asUser(a)
  const colony = (
    await db.query<{ id: string }>(
      "insert into isopod_colonies(name,species,starting_count) values ('Dairy cow','Porcellio laevis',0) returning id",
    )
  ).rows[0]!.id
  const event = (
    await db.query<{ id: string }>(
      "insert into isopod_events(colony_id,kind,occurred_at,count) values ($1,'Population count',now(),0) returning id",
      [colony],
    )
  ).rows[0]!.id
  await expect(
    db.query(
      "insert into isopod_events(colony_id,kind,occurred_at,count) values ($1,'Population count',now(),-1)",
      [colony],
    ),
  ).rejects.toThrow()
  await expect(
    db.query('update isopod_colonies set target_humidity=101 where id=$1', [
      colony,
    ]),
  ).rejects.toThrow()
  await expect(
    db.query('delete from isopod_colonies where id=$1', [colony]),
  ).rejects.toThrow()
  await db.query("update isopod_colonies set status='Archived' where id=$1", [
    colony,
  ])
  expect((await db.query('select * from isopod_events')).rows).toHaveLength(1)
  await asUser(b)
  expect((await db.query('select * from isopod_colonies')).rows).toHaveLength(0)
  expect((await db.query('select * from isopod_events')).rows).toHaveLength(0)
  await expect(
    db.query(
      "insert into isopod_events(colony_id,kind,occurred_at,notes) values ($1,'Feeding',now(),'food')",
      [colony],
    ),
  ).rejects.toThrow()
  await asUser(a)
  await db.query('delete from isopod_events where id=$1', [event])
  expect((await db.query('select * from isopod_events')).rows).toHaveLength(0)
})
