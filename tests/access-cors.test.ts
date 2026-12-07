import assert from 'node:assert/strict';
import test from 'node:test';
import Fastify from 'fastify';
import { accessCookie, registerLocalAccess } from '../src/server/access.ts';
import { serverNetwork } from '../src/server/network.ts';

const backendOrigin = 'https://api.example.test';
const frontendOrigin = 'https://web.example.test';
const key = 'A'.repeat(43);

test('NOD_WEB_ORIGIN parses a strict HTTPS origin allowlist', () => {
  assert.deepEqual(
    serverNetwork({
      NOD_PUBLIC_URL: backendOrigin,
      NOD_AUTH_TOKEN: key,
      NOD_WEB_ORIGIN: `${frontendOrigin}, https://other.example.test/`,
    }).webOrigins,
    [frontendOrigin, 'https://other.example.test'],
  );
  assert.deepEqual(serverNetwork({}).webOrigins, []);
  for (const NOD_WEB_ORIGIN of [
    'http://web.example.test',
    'https://web.example.test/path',
    '*',
    '',
  ])
    assert.throws(() => serverNetwork({ NOD_WEB_ORIGIN }), /NOD_WEB_ORIGIN/);
});

test('separate frontend preflights and session cookies are credentialed and origin-limited', async () => {
  const app = Fastify();
  registerLocalAccess(app, 4310, {
    key,
    origin: backendOrigin,
    bearer: true,
    webOrigins: [frontendOrigin],
  });
  app.get('/api/state', async () => ({ ok: true }));
  await app.ready();
  try {
    const preflight = await app.inject({
      method: 'OPTIONS',
      url: '/api/messages',
      headers: {
        host: 'api.example.test',
        origin: frontendOrigin,
        'sec-fetch-site': 'cross-site',
        'access-control-request-method': 'POST',
        'access-control-request-headers': 'content-type,x-nod-account',
      },
    });
    assert.equal(preflight.statusCode, 204);
    assert.equal(preflight.headers['access-control-allow-origin'], frontendOrigin);
    assert.equal(preflight.headers['access-control-allow-credentials'], 'true');
    assert.match(String(preflight.headers['access-control-allow-headers'] ?? ''), /X-nod-Account/i);

    const unauthenticated = await app.inject({
      url: '/api/state',
      headers: {
        host: 'api.example.test',
        origin: frontendOrigin,
        'sec-fetch-site': 'cross-site',
      },
    });
    assert.equal(unauthenticated.statusCode, 401);
    assert.equal(unauthenticated.headers['access-control-allow-origin'], frontendOrigin);

    const access = await app.inject({
      method: 'POST',
      url: '/api/access',
      headers: {
        host: 'api.example.test',
        origin: frontendOrigin,
        'sec-fetch-site': 'cross-site',
      },
      payload: { key },
    });
    assert.equal(access.statusCode, 204);
    assert.match(String(access.headers['set-cookie'] ?? ''), /SameSite=None; Secure; Partitioned/);
    assert.match(String(access.headers['set-cookie'] ?? ''), /Path=\//);

    const state = await app.inject({
      url: '/api/state',
      headers: {
        host: 'api.example.test',
        origin: frontendOrigin,
        'sec-fetch-site': 'cross-site',
        cookie: `${accessCookie(4310)}=${key}`,
      },
    });
    assert.equal(state.statusCode, 200);
    assert.equal(state.headers['access-control-allow-origin'], frontendOrigin);
  } finally {
    await app.close();
  }
});

test('same-origin access keeps the existing Strict cookie and rejects other origins', async () => {
  const app = Fastify();
  registerLocalAccess(app, 4310, { key, origin: backendOrigin });
  await app.ready();
  try {
    const access = await app.inject({
      method: 'POST',
      url: '/api/access',
      headers: { host: 'api.example.test', origin: backendOrigin },
      payload: { key },
    });
    assert.equal(access.statusCode, 204);
    assert.match(String(access.headers['set-cookie'] ?? ''), /SameSite=Strict/);
    assert.doesNotMatch(String(access.headers['set-cookie'] ?? ''), /Partitioned/);

    const denied = await app.inject({
      method: 'OPTIONS',
      url: '/api/state',
      headers: {
        host: 'api.example.test',
        origin: frontendOrigin,
        'access-control-request-method': 'GET',
      },
    });
    assert.equal(denied.statusCode, 403);
  } finally {
    await app.close();
  }
});
