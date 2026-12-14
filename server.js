/**
 * @redaq/editor/server — the host's server side (Node 18+, Bun, Deno): sign the editor
 * config, check what the Redaq server posts to the callback, and ask the Redaq server about a session.
 *
 *   import { signConfig, verifyCallback, sessionApi } from '@redaq/editor/server';
 */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

const b64url = (b) => Buffer.from(b).toString('base64url');
const hmac = (secret, data) => createHmac('sha256', secret).update(data).digest();
const now = () => Math.floor(Date.now() / 1000);

/** HS256 JWT of `claims`. */
export function sign(claims, secret) {
  const head = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = b64url(JSON.stringify(claims));
  return `${head}.${body}.${b64url(hmac(secret, `${head}.${body}`))}`;
}

/** The claims of an HS256 JWT signed with `secret` and not expired, else null. */
export function verify(token, secret) {
  const [head, body, sig, extra] = String(token ?? '').split('.');
  if (!head || !body || !sig || extra !== undefined) return null;
  const want = hmac(secret, `${head}.${body}`);
  const got = Buffer.from(sig, 'base64url');
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try {
    const claims = JSON.parse(Buffer.from(body, 'base64url').toString());
    return typeof claims.exp === 'number' && claims.exp >= now() ? claims : null;
  } catch {
    return null;
  }
}

/** The config JWT for `openEditor` / `<RedaqEditor token>`, valid `ttl` seconds. */
export function signConfig(config, secret, { ttl = 600 } = {}) {
  const iat = now();
  return sign({ ...config, iat, exp: iat + ttl }, secret);
}

/**
 * The server's callback, checked: signed with `secret`, not expired, for `key` (when given),
 * and the body is the file it claims (`closed` comes with no body). The claims, or null.
 */
export function verifyCallback({ authorization, body, secret, key }) {
  const claims = verify(String(authorization ?? '').replace(/^Bearer /, ''), secret);
  if (!claims || (key !== undefined && claims.key !== key)) return null;
  const bytes = body ?? new Uint8Array();
  const intact =
    claims.status === 'closed'
      ? bytes.length === 0
      : claims.sha256 === createHash('sha256').update(bytes).digest('hex');
  return intact ? claims : null;
}

/**
 * The server's session API for one document key. Each call fails with `err.message` the
 * server's code (`unknown_key`, `session_ended`, `save_failed`, …) and `err.status`.
 */
export function sessionApi({ server, key, secret }) {
  async function call(path, method = 'GET') {
    const iat = now();
    const res = await fetch(new URL(`/api/v1/session${path}`, server), {
      method,
      headers: { authorization: `Bearer ${sign({ key, iat, exp: iat + 60 }, secret)}` },
    });
    const body = await res.json().catch(() => null);
    if (res.ok) return body;
    throw Object.assign(new Error(body?.error ?? `http_${res.status}`), { status: res.status });
  }
  return {
    get: () => call(''),
    save: () => call('/save', 'POST'),
    end: ({ save = false } = {}) => call(`/end${save ? '?save=true' : ''}`, 'POST'),
  };
}
