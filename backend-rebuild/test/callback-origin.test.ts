import assert from 'node:assert/strict';
import test from 'node:test';
import { callbackOrigin } from '../src/callback-origin.js';

test('callback origin uses the exact forwarded Codespaces web origin', () => {
  assert.equal(
    callbackOrigin({
      CODESPACE_NAME: 'nod-workspace',
      GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN: 'app.github.dev',
    }),
    'https://nod-workspace-5173.app.github.dev',
  );
});

test('callback origin accepts an explicit web origin and rejects unsafe URLs', () => {
  assert.equal(
    callbackOrigin({ NOD_CALLBACK_ORIGIN: 'https://nod.example/' }),
    'https://nod.example',
  );
  assert.equal(callbackOrigin({}), undefined);
  for (const value of [
    'http://remote.example',
    'https://nod.example/path',
    'https://user@nod.example',
    'https://nod.example?redirect=other',
  ])
    assert.throws(() => callbackOrigin({ NOD_CALLBACK_ORIGIN: value }));
});
