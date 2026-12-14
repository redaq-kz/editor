import { expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { sessionApi, sign, signConfig, verify, verifyCallback } from '../server.js';

const SECRET = 'test_secret';
const now = () => Math.floor(Date.now() / 1000);
const file = new TextEncoder().encode('docx bytes');
const sha = createHash('sha256').update(file).digest('hex');
const saved = (over = {}) =>
  `Bearer ${sign({ key: 'k1', status: 'saved', reason: 'auto', sha256: sha, authors: [], iat: now(), exp: now() + 300, ...over }, SECRET)}`;

test('a signed config verifies with its expiry', () => {
  const token = signConfig({ document: { key: 'k1', url: 'u', fileType: 'docx' }, editor: { user: { id: 'a' } } }, SECRET, { ttl: 60 });
  const claims = verify(token, SECRET);
  expect(claims.document.key).toBe('k1');
  expect(claims.exp - claims.iat).toBe(60);
  expect(verify(token, 'other')).toBeNull();
});

test('a callback is accepted only intact, in time and for its key', () => {
  const ok = { authorization: saved(), body: file, secret: SECRET, key: 'k1' };
  expect(verifyCallback(ok)?.status).toBe('saved');
  expect(verifyCallback({ ...ok, key: 'k2' })).toBeNull();
  expect(verifyCallback({ ...ok, body: new TextEncoder().encode('other') })).toBeNull();
  expect(verifyCallback({ ...ok, authorization: saved({ exp: now() - 1 }) })).toBeNull();
  expect(verifyCallback({ ...ok, secret: 'other' })).toBeNull();
  const [h, , s] = saved().split('.');
  const forged = `${h}.${Buffer.from(JSON.stringify({ key: 'k1', exp: now() + 9 })).toString('base64url')}.${s}`;
  expect(verifyCallback({ ...ok, authorization: forged })).toBeNull();
  expect(verifyCallback({ ...ok, authorization: undefined })).toBeNull();
});

test('closed comes without a body', () => {
  const closed = saved({ status: 'closed', reason: 'closed', sha256: undefined });
  expect(verifyCallback({ authorization: closed, body: new Uint8Array(), secret: SECRET })?.status).toBe('closed');
  expect(verifyCallback({ authorization: closed, body: file, secret: SECRET })).toBeNull();
});

test('superseded carries the previous file and is checked like saved', () => {
  const superseded = saved({ status: 'superseded', reason: 'replaced' });
  expect(verifyCallback({ authorization: superseded, body: file, secret: SECRET, key: 'k1' })?.status).toBe('superseded');
  expect(verifyCallback({ authorization: superseded, body: new Uint8Array(), secret: SECRET })).toBeNull();
});

test('the session API signs the key and surfaces the server code', async () => {
  const seen = [];
  const server = Bun.serve({
    port: 0,
    fetch(req) {
      const url = new URL(req.url);
      const claims = verify(req.headers.get('authorization').slice(7), SECRET);
      seen.push([req.method, url.pathname + url.search, claims.key, claims.exp - claims.iat]);
      if (url.pathname.endsWith('/save')) return Response.json({ error: 'session_ended' }, { status: 410 });
      return Response.json({ key: claims.key, ended_at_ms: 1 });
    },
  });
  try {
    const api = sessionApi({ server: server.url.href, key: 'contract:1', secret: SECRET });
    expect((await api.get()).key).toBe('contract:1');
    await api.end({ save: true });
    const err = await api.save().catch((e) => e);
    expect([err.message, err.status]).toEqual(['session_ended', 410]);
    expect(seen).toEqual([
      ['GET', '/api/v1/session', 'contract:1', 60],
      ['POST', '/api/v1/session/end?save=true', 'contract:1', 60],
      ['POST', '/api/v1/session/save', 'contract:1', 60],
    ]);
  } finally {
    server.stop();
  }
});
