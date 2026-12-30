import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import { OUTSIDER, PLAYER, TESTER, openDatabase } from './helpers/database.mjs';

let db;
before(async () => { db = await openDatabase(); });
after(() => db.close());

const change = (kind, id, data) => ({ kind, id, data });
const refused = (promise) => assert.rejects(promise, /permission denied|row-level security|not a player/);
const TABLES = ['records', 'players', 'results'];

test('someone who is not signed in can do nothing', async () => {
  for (const table of TABLES) await refused(db.as(null, `select * from up_the_leagues.${table}`));
  await refused(db.sync(null));
});

test('a login for another app in the project can do nothing', async () => {
  await refused(db.sync(OUTSIDER, [change('answers', 'x', {})]));
  assert.deepEqual(await db.as(OUTSIDER, 'select * from up_the_leagues.records'), []);
  await refused(db.as(OUTSIDER, `insert into up_the_leagues.records (kind, id, data) values ('answers', 'x', '{}')`));
  await refused(db.as(OUTSIDER, `insert into up_the_leagues.players (user_id) values ('${OUTSIDER}')`));
});

test('a player cannot see, change or add to another player\'s records', async () => {
  await db.sync(PLAYER, [change('settings', 'club-name', { value: 'Harbour Rovers', updatedAt: 5 })]);
  assert.deepEqual((await db.sync(TESTER)).records, []);
  assert.deepEqual(await db.as(TESTER, 'select * from up_the_leagues.records'), []);
  assert.deepEqual((await db.as(TESTER, 'select user_id from up_the_leagues.players')).map((row) => row.user_id), [TESTER]);
  assert.deepEqual(await db.as(TESTER, `update up_the_leagues.records set data = '{}' returning id`), []);
  await refused(db.as(TESTER,
    `insert into up_the_leagues.records (user_id, kind, id, data) values ('${PLAYER}', 'answers', 'x', '{}')`));
  // The same ID belongs to each player separately.
  await db.sync(TESTER, [change('settings', 'club-name', { value: 'Test Town', updatedAt: 9 })]);
  assert.equal((await db.sync(PLAYER)).records[0].data.value, 'Harbour Rovers');
});

test('nothing can be deleted, even by its owner', async () => {
  await refused(db.as(PLAYER, 'delete from up_the_leagues.records'));
  await refused(db.as(PLAYER, 'truncate up_the_leagues.records'));
});

test('a device gets what it is missing, and not what it just sent', async () => {
  const other = await openDatabase();
  const first = await other.sync(PLAYER, [change('answers', 'a', { correct: true })]);
  assert.deepEqual(first.records, []);
  const phone = await other.sync(PLAYER, [change('answers', 'b', { correct: false })]);
  assert.deepEqual(phone.records, [change('answers', 'a', { correct: true })]);
  assert.deepEqual((await other.sync(PLAYER, [], first.cursor)).records, [change('answers', 'b', { correct: false })]);
  assert.deepEqual(await other.sync(PLAYER, [], phone.cursor), { records: [], cursor: phone.cursor, more: false });
  await other.close();
});

test('long histories arrive in pages', async () => {
  const other = await openDatabase();
  const many = Array.from({ length: 2300 }, (_, n) => change('answers', `a${n}`, { n }));
  for (let from = 0; from < many.length; from += 500) await other.sync(PLAYER, many.slice(from, from + 500));
  const ids = new Set();
  let page = { cursor: 0, more: true };
  while (page.more) {
    page = await other.sync(PLAYER, [], page.cursor);
    for (const { id } of page.records) ids.add(id);
  }
  assert.equal(ids.size, 2300);
  await other.close();
});

test('when two copies clash, the right one is kept and the device is told', async () => {
  const other = await openDatabase();
  const clash = async (kind, here, sent) => {
    const id = `${kind}-${Math.random()}`;
    await other.sync(PLAYER, [change(kind, id, here)]);
    const { cursor } = await other.sync(PLAYER);
    const { records } = await other.sync(PLAYER, [change(kind, id, sent)], cursor);
    const kept = (await other.as(PLAYER, 'select data from up_the_leagues.records where id = $1', [id]))[0].data;
    // Told only when what it sent lost.
    assert.deepEqual(records, kept.name === sent.name ? [] : [change(kind, id, here)]);
    return kept.name;
  };
  const open = (updatedAt) => ({ finishedAt: null, updatedAt });
  const done = (at) => ({ finishedAt: at, updatedAt: at });
  const here = (data) => ({ name: 'here', ...data });
  const sent = (data) => ({ name: 'sent', ...data });
  assert.equal(await clash('answers', here({ answeredAt: 9 }), sent({ answeredAt: 1 })), 'here');
  assert.equal(await clash('matches', here(open(1)), sent(open(2))), 'sent');
  assert.equal(await clash('matches', here(open(2)), sent(open(1))), 'here');
  assert.equal(await clash('matches', here(open(9)), sent(done(5))), 'sent');
  assert.equal(await clash('matches', here(done(5)), sent(open(9))), 'here');
  assert.equal(await clash('matches', here(done(5)), sent(done(9))), 'here');
  assert.equal(await clash('seasons', here({ startedAt: 5 }), sent({ startedAt: 4 })), 'sent');
  assert.equal(await clash('seasons', here({ startedAt: 5 }), sent({ startedAt: 6 })), 'here');
  assert.equal(await clash('settings', here({ updatedAt: 5 }), sent({ updatedAt: 6 })), 'sent');
  assert.equal(await clash('settings', here({ updatedAt: 5 }), sent({ updatedAt: 4 })), 'here');
  await other.close();
});
