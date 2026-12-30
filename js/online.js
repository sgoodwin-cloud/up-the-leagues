// Talks to the online copy: signing in, staying signed in and exchanging records.
import { ONLINE_KEY, ONLINE_URL } from './online-config.js';

const TIME_LIMIT = 20_000;
// Swap the pass for a new one a little before it runs out.
const EARLY = 60_000;

// code is 'offline', 'busy', 'wrong-details', 'signed-out', 'expired',
// 'not-a-player' or 'failed'.
const problem = (code) => Object.assign(new Error(`Online copy: ${code}`), { code });

async function post(path, body, headers = {}) {
  let response;
  try {
    response = await fetch(`${ONLINE_URL}${path}`, {
      method: 'POST',
      headers: { apikey: ONLINE_KEY, 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      cache: 'no-store',
      signal: AbortSignal.timeout(TIME_LIMIT),
    });
  } catch {
    throw problem('offline');
  }
  if (response.status === 429) throw problem('busy');
  if (response.status >= 500) throw problem('offline');
  const answer = await response.json().catch(() => null);
  return { ok: response.ok && answer !== null, status: response.status, answer };
}

const toSession = ({ access_token, refresh_token, expires_in, user }) => ({
  pass: access_token,
  renewal: refresh_token,
  endsAt: Date.now() + expires_in * 1000,
  userId: user.id,
});

export async function signIn(email, password) {
  const { ok, status, answer } = await post('/auth/v1/token?grant_type=password', { email, password });
  if (ok) return toSession(answer);
  throw problem(status === 400 ? 'wrong-details' : 'failed');
}

export async function renew(session) {
  const { ok, status, answer } = await post('/auth/v1/token?grant_type=refresh_token', { refresh_token: session.renewal });
  if (ok) return toSession(answer);
  throw problem([400, 401, 403].includes(status) ? 'signed-out' : 'failed');
}

export const needsRenewing = ({ endsAt }) => Date.now() > endsAt - EARLY;

// Ends this device's sign-in and leaves the others alone.
export async function signOut({ pass }) {
  await fetch(`${ONLINE_URL}/auth/v1/logout?scope=local`, {
    method: 'POST',
    headers: { apikey: ONLINE_KEY, authorization: `Bearer ${pass}` },
    signal: AbortSignal.timeout(TIME_LIMIT),
  });
}

// Sends changes and returns { records, cursor, more }.
export async function exchange({ pass }, changes, after) {
  const { ok, status, answer } = await post('/rest/v1/rpc/sync', { changes, after }, {
    authorization: `Bearer ${pass}`,
    'content-profile': 'up_the_leagues',
  });
  if (ok) return answer;
  if (status === 401) throw problem('expired');
  throw problem(status === 403 ? 'not-a-player' : 'failed');
}
