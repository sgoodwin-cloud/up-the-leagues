// The real database setup, running in a pretend Supabase project.
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const SETUP = new URL('../../supabase/up-the-leagues.sql', import.meta.url);
export const PLAYER = '00000000-0000-4000-8000-000000000001';
export const TESTER = '00000000-0000-4000-8000-000000000002';
// Has a login for another app in the same project, but isn't a player.
export const OUTSIDER = '00000000-0000-4000-8000-000000000003';

export async function openDatabase() {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated;
    insert into auth.users values ('${PLAYER}'), ('${TESTER}'), ('${OUTSIDER}');
  `);
  await db.exec(await readFile(SETUP, 'utf8'));
  await db.exec(`insert into up_the_leagues.players (user_id) values ('${PLAYER}'), ('${TESTER}')`);

  // Runs a query the way the website would, signed in as this user, or as nobody.
  const as = (user, query, values = []) => db.transaction(async (tx) => {
    await tx.exec(user
      ? `set local role authenticated; set local "request.jwt.claim.sub" = '${user}'`
      : 'set local role anon');
    return (await tx.query(query, values)).rows;
  });
  return {
    as,
    sync: async (user, changes = [], after = 0) => (await as(user,
      'select up_the_leagues.sync($1::jsonb, $2) as result', [JSON.stringify(changes), after]))[0].result,
    close: () => db.close(),
  };
}
