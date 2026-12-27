import test from 'node:test';
import assert from 'node:assert/strict';
import { db, as } from './pg.mjs';
test('RLS: әр пайдаланушы тек өз дерегін көреді', async () => {
  const pg = await db(), A = '00000000-0000-0000-0000-00000000000a', B = '00000000-0000-0000-0000-00000000000b';
  const put = (u, owner, text, t) => as(pg, u, `insert into records(user_id,id,kind,data,updated_at) values('${owner}','e','entry','{"t":"${text}"}',${t}) on conflict(user_id,id) do update set data=excluded.data, updated_at=excluded.updated_at`);
  await put(A, A, 'a1', 10);
  assert.equal((await as(pg, B, 'select * from records')).rows.length, 0);
  await assert.rejects(put(B, A, 'hack', 99));
  assert.equal((await as(pg, B, `update records set data='{}', updated_at=999`)).affectedRows, 0);
  await put(A, A, 'old', 5);
  assert.equal((await as(pg, A, 'select data from records')).rows[0].data.t, 'a1');
  await assert.rejects(as(pg, null, 'select * from records'));
  await assert.rejects(as(pg, A, 'delete from records'));
});

test('тарих: басылған және кешіккен нұсқа сақталады, бөтен адам көрмейді', async () => {
  const pg = await db(), A = '00000000-0000-0000-0000-00000000000a', B = '00000000-0000-0000-0000-00000000000b';
  const put = (text, t) => as(pg, A, `insert into records(user_id,id,kind,data,updated_at) values('${A}','e','entry','{"t":"${text}"}',${t}) on conflict(user_id,id) do update set data=excluded.data, updated_at=excluded.updated_at`);
  await put('a', 10); await put('b', 20); await put('late', 15);
  assert.equal((await as(pg, A, 'select data from records')).rows[0].data.t, 'b');
  assert.deepEqual((await as(pg, A, 'select data from records_history order by n')).rows.map((r) => r.data.t), ['a', 'late']);
  assert.equal((await as(pg, B, 'select * from records_history')).rows.length, 0);
  await assert.rejects(as(pg, A, 'delete from records_history'));
});
