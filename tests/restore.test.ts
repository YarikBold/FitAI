import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';

const legacy = ['profiles', 'food_logs', 'fasting_sessions'];

// Compare catalog privileges, policy definitions and actual records on a new cluster.
async function snapshot(db: PGlite) {
  const { rows: permissions } = await db.query(
    `select relname, relrowsecurity, relacl::text as grants
      from pg_class where relnamespace='public'::regnamespace and relkind='r' order by relname`,
  );
  const { rows: policies } = await db.query(
    "select * from pg_policies where schemaname='public' order by tablename, policyname",
  );
  const contents = [];
  for (const { relname } of permissions as { relname: string }[]) {
    contents.push((await db.query(`select * from public.${relname} order by 1,2`)).rows);
  }
  return { permissions, policies, contents };
}

async function restoreCopy(db: PGlite) {
  const expected = await snapshot(db);
  const copy = new PGlite({ loadDataDir: await db.dumpDataDir('none') });
  assert.deepEqual(await snapshot(copy), expected);
  return copy;
}

test('Restore legacy and migrated databases with their records, roles and isolation intact', async () => {
  let pg = new PGlite();
  const a = '00000000-0000-4000-8000-000000000001',
    b = '00000000-0000-4000-8000-000000000002';
  try {
    await pg.exec(`create role anon; create role authenticated; create schema auth;
 create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz, deleted_at timestamptz, banned_until timestamptz);
 insert into auth.users(id,email,email_confirmed_at) values ('${a}','a@example.invalid',now()),('${b}','b@example.invalid',null);
 create function auth.uid() returns uuid language sql stable as $$select current_setting('app.uid')::uuid$$;
 create table profiles(user_id text primary key, name text);
 create table food_logs(user_id text, logged_at timestamptz, title text);
 create table fasting_sessions(user_id uuid, start_time timestamptz);
 insert into profiles values ('${a}','A'),('${b}','B');
 insert into food_logs values ('${a}','2026-03-01 09:00Z','early'),('${a}','2026-03-01 12:00Z','late');
 insert into fasting_sessions values ('${a}','2026-03-01 12:00Z');`);

    for (const table of legacy) {
      await pg.exec(`grant all on ${table} to anon, authenticated;
        create policy legacy_read on ${table} for select using (true);`);
    }
    const before = await restoreCopy(pg);
    await pg.close();
    pg = before;
    await pg.exec('set role anon');
    for (const table of legacy) assert.ok((await pg.query(`select * from ${table}`)).rows.length);
    await pg.exec('reset role');
    const original = (await snapshot(pg)).contents;
    await pg.exec(readFileSync('calzen-stage1.sql', 'utf8'));
    await pg.exec(readFileSync('tests/legacy-access.sql', 'utf8'));
    assert.equal((await pg.query('select * from fitai_diaries')).rows.length, 0);
    for (const [i, table] of [...legacy].sort().entries())
      assert.deepEqual((await pg.query(`select * from ${table} order by 1,2`)).rows, original[i]);
    assert.equal((await pg.query('select * from food_logs')).rows.length, 2);
    await pg.exec(`set role authenticated; set app.uid='${a}';
 insert into fitai_diaries values ('${a}',1,'{}');`);
    assert.equal(
      (await pg.query('update fitai_diaries set version=2 where version=1 returning version')).rows.length,
      1,
    );
    assert.equal(
      (await pg.query('update fitai_diaries set version=2 where version=1 returning version')).rows.length,
      0,
    );
    assert.deepEqual((await pg.query('select title from food_logs order by logged_at desc')).rows, [
      { title: 'late' },
      { title: 'early' },
    ]);
    await pg.exec('reset role');
    const after = await restoreCopy(pg);
    await pg.close();
    pg = after;
    await pg.exec(`set role authenticated; set app.uid='${a}'`);
    assert.deepEqual((await pg.query('select version::int from fitai_diaries')).rows, [{ version: 2 }]);
    await assert.rejects(pg.exec("update profiles set name='changed'"), /permission denied/);
    await pg.exec(`set app.uid='${b}'`);
    assert.equal((await pg.query('select * from profiles')).rows.length, 0);
    for (const table of legacy) {
      assert.equal((await pg.query(`select * from ${table} where user_id='${a}'`)).rows.length, 0);
      await assert.rejects(pg.exec(`delete from ${table}`), /permission denied/);
    }
    assert.equal((await pg.query('select * from fitai_diaries')).rows.length, 0);
    assert.equal((await pg.query('update fitai_diaries set version=3 returning version')).rows.length, 0);
    await assert.rejects(pg.exec(`insert into fitai_diaries values ('${a}',1,'{}')`), /row-level security/);
    await assert.rejects(pg.exec(`insert into fitai_diaries values ('${b}',1,'{}')`), /row-level security/);
    await pg.exec(`reset role; update auth.users set email_confirmed_at=now() where id='${b}';
      set role authenticated; insert into fitai_diaries values ('${b}',1,'{}');`);
    assert.deepEqual((await pg.query('select user_id from fitai_diaries')).rows, [{ user_id: b }]);
    // Compatibility rehearsal only: allow a verified owner to edit one field.
    await pg.exec(`reset role;
      grant update(name) on profiles to authenticated;
      create policy fixture_edit on profiles for update to authenticated using (true);
      set role authenticated;`);
    assert.equal(
      (await pg.query(`update profiles set name='updated' where user_id='${a}' returning name`)).rows.length,
      0,
    );
    assert.deepEqual((await pg.query("update profiles set name='updated' returning user_id")).rows, [
      { user_id: b },
    ]);
    await assert.rejects(pg.exec(`update profiles set user_id='${a}'`), /permission denied/);
    await assert.rejects(pg.exec(`update fitai_diaries set user_id='${a}'`), /row-level security/);
    for (const change of [
      'email_confirmed_at=null',
      'deleted_at=now()',
      "banned_until=now()+interval '1 day'",
    ]) {
      await pg.exec(`reset role; update auth.users set email_confirmed_at=now(),deleted_at=null,banned_until=null;
        update auth.users set ${change} where id='${b}'; set role authenticated;`);
      assert.equal((await pg.query('select * from fitai_diaries')).rows.length, 0);
      assert.equal((await pg.query("update profiles set name='blocked' returning name")).rows.length, 0);
      assert.equal((await pg.query('select * from profiles')).rows.length, 0);
      assert.equal((await pg.query('update fitai_diaries set version=3 returning version')).rows.length, 0);
    }
    await pg.exec('set role anon');
    await assert.rejects(pg.exec('select fitai_private.confirmed_user_id()'), /permission denied/);
    for (const table of legacy) await assert.rejects(pg.exec(`select * from ${table}`), /permission denied/);
    await assert.rejects(pg.exec('select * from fitai_diaries'), /permission denied/);
  } finally {
    await pg.close();
  }
});
