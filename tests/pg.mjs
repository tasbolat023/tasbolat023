// Нағыз PostgreSQL (PGlite) + Supabase-тің auth бөлігін алмастыратын шағын қабат
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
export async function db() {
  const pg = new PGlite();
  await pg.exec(`create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    create role anon; create role authenticated; grant usage on schema public, auth to anon, authenticated;
    insert into auth.users values ('00000000-0000-0000-0000-00000000000a'),('00000000-0000-0000-0000-00000000000b');`);
  await pg.exec(readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8'));
  return pg;
}
let chain = Promise.resolve();
export function as(pg, uid, sql, params = []) {
  const run = chain.then(async () => {
    await pg.exec(`set test.uid = '${uid ?? ''}'; set role ${uid ? 'authenticated' : 'anon'};`);
    try { return await pg.query(sql, params); } finally { await pg.exec('reset role'); }
  });
  chain = run.catch(() => {});
  return run;
}
