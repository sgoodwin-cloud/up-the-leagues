// A pretend Supabase project: sign-in and the sync function over HTTP, with
// the real database setup behind it.
import { createServer } from 'node:http';
import { OUTSIDER, PLAYER, TESTER, openDatabase } from './database.mjs';

const LOGINS = {
  'player@example.com': PLAYER,
  'tester@example.com': TESTER,
  'outsider@example.com': OUTSIDER,
};
export const PASSWORD = 'correct horse';

export async function startCloud() {
  const db = await openDatabase();
  const cloud = { down: false, delay: 0, calls: 0, db };
  let passes = new Map();
  let renewals = new Map();
  let count = 0;

  function newSession(user) {
    count += 1;
    passes.set(`pass-${count}`, user);
    renewals.set(`renewal-${count}`, user);
    return { access_token: `pass-${count}`, refresh_token: `renewal-${count}`, expires_in: 3600, user: { id: user } };
  }
  // As when an hour has gone by.
  cloud.endPasses = () => { passes = new Map(); };
  // As when a device's sign-in is ended from the project's own pages.
  cloud.endSessions = () => { passes = new Map(); renewals = new Map(); };

  async function answer(request, url, body) {
    if (url.pathname === '/auth/v1/token') {
      if (url.searchParams.get('grant_type') === 'password') {
        const user = body.password === PASSWORD && LOGINS[body.email];
        return user ? [200, newSession(user)] : [400, { error_code: 'invalid_credentials' }];
      }
      // Each renewal works once.
      const user = renewals.get(body.refresh_token);
      renewals.delete(body.refresh_token);
      return user ? [200, newSession(user)] : [400, { error_code: 'refresh_token_not_found' }];
    }
    if (url.pathname === '/auth/v1/logout') return [200, {}];
    const user = passes.get(request.headers.authorization?.replace('Bearer ', ''));
    if (!user) return [401, { code: 'PGRST301' }];
    if (url.pathname !== '/rest/v1/rpc/sync' || request.headers['content-profile'] !== 'up_the_leagues') return [404, {}];
    cloud.calls += 1;
    try {
      return [200, await db.sync(user, body.changes, body.after)];
    } catch (error) {
      return [error.code === '42501' ? 403 : 400, { code: error.code, message: error.message }];
    }
  }

  const server = createServer(async (request, response) => {
    if (cloud.down) return void request.destroy();
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': 'apikey, authorization, content-type, content-profile',
      'content-type': 'application/json',
    };
    if (request.method === 'OPTIONS') return void response.writeHead(204, headers).end();
    const [status, reply] = await answer(
      request, new URL(request.url, 'http://localhost'), JSON.parse(Buffer.concat(chunks).toString() || '{}'));
    if (cloud.delay) await new Promise((resolve) => { setTimeout(resolve, cloud.delay); });
    response.writeHead(status, headers).end(JSON.stringify(reply));
  });
  await new Promise((ready) => { server.listen(0, '127.0.0.1', ready); });
  cloud.url = `http://localhost:${server.address().port}`;
  cloud.close = async () => {
    server.closeAllConnections();
    await new Promise((closed) => { server.close(closed); });
    await db.close();
  };
  return cloud;
}
