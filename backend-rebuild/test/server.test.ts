import assert from 'node:assert/strict';
import test from 'node:test';
import type { AccountSettings, AccountUpdate, SessionResponse } from '../../src/shared/account.ts';
import type { Message, MessageHistoryPage } from '../../src/shared/contracts.ts';
import type { AccountStore } from '../src/account-store.js';
import { isEnabledRoute } from '../src/chat-routes.js';
import { createServer } from '../src/server.js';
import type { MessageHistoryQuery, MessageHistoryStore } from '../src/message-history.js';

const authToken = 'A'.repeat(43);
const host = '127.0.0.1:4311';

test('runtime only exposes chat and directly related routes', () => {
  assert.equal(isEnabledRoute('GET', '/api/state'), true);
  assert.equal(isEnabledRoute('POST', '/api/messages'), true);
  assert.equal(isEnabledRoute('GET', '/api/artifacts/123/metadata'), true);
  assert.equal(isEnabledRoute('GET', '/api/preferences'), true);
  assert.equal(isEnabledRoute('GET', '/api/speech'), true);
  assert.equal(isEnabledRoute('GET', '/api/models'), true);
  assert.equal(isEnabledRoute('GET', '/api/vault'), true);
  assert.equal(isEnabledRoute('GET', '/api/vault/activity'), true);
  assert.equal(isEnabledRoute('GET', '/api/apps'), true);
  assert.equal(isEnabledRoute('GET', '/api/apps/callback'), true);
  assert.equal(isEnabledRoute('POST', '/api/apps/gmail/connect'), true);
  assert.equal(
    isEnabledRoute(
      'POST',
      '/api/apps/gmail/accounts/123e4567-e89b-12d3-a456-426614174000/disconnect',
    ),
    true,
  );
  assert.equal(isEnabledRoute('POST', '/api/apps/setup-status'), true);
  assert.equal(isEnabledRoute('POST', '/api/apps/discovery/123/authorize'), true);
  assert.equal(isEnabledRoute('GET', `/api/apps/connect/${'a'.repeat(43)}`), true);
  assert.equal(isEnabledRoute('GET', '/api/trust'), true);
  assert.equal(isEnabledRoute('GET', '/api/trust/entries'), true);
  assert.equal(
    isEnabledRoute('GET', '/api/trust/entries/123e4567-e89b-12d3-a456-426614174000/steps'),
    true,
  );
  assert.equal(
    isEnabledRoute('GET', '/api/trust/commands/123e4567-e89b-12d3-a456-426614174000'),
    true,
  );
  assert.equal(isEnabledRoute('GET', '/api/trust/export'), true);
  assert.equal(isEnabledRoute('PUT', '/api/trust/limit'), true);
  assert.equal(isEnabledRoute('GET', '/api/memory'), true);
  assert.equal(isEnabledRoute('GET', '/api/memory/export'), true);
  assert.equal(isEnabledRoute('PATCH', '/api/memory/notes/about/my-note'), true);
  assert.equal(isEnabledRoute('DELETE', '/api/memory/notes/about/my-note'), true);
  assert.equal(isEnabledRoute('POST', '/api/memory/notes/about/my-note/archive'), true);
  assert.equal(isEnabledRoute('GET', '/api/memory/skills/weekly-report/history'), true);
  assert.equal(isEnabledRoute('POST', '/api/memory/skills/weekly-report/restore'), true);
  assert.equal(isEnabledRoute('POST', '/api/interactions/123/select'), true);
  assert.equal(isEnabledRoute('POST', '/api/apps/mail/connect/extra'), false);
  assert.equal(isEnabledRoute('POST', '/api/webhooks/telegram'), false);
  assert.equal(isEnabledRoute('GET', '/api/apps/discovery/123/unknown'), false);
  assert.equal(isEnabledRoute('POST', '/api/trust/limit'), false);
  assert.equal(isEnabledRoute('POST', '/api/vault/import'), true);
  assert.equal(
    isEnabledRoute('POST', '/api/vault/123e4567-e89b-12d3-a456-426614174000/details'),
    true,
  );
  assert.equal(
    isEnabledRoute('POST', '/api/vault/123e4567-e89b-12d3-a456-426614174000/password'),
    true,
  );
  assert.equal(
    isEnabledRoute('GET', '/api/vault/123e4567-e89b-12d3-a456-426614174000/details'),
    false,
  );
  assert.equal(
    isEnabledRoute('POST', '/api/vault/123e4567-e89b-12d3-a456-42661417400x/details'),
    false,
  );
  assert.equal(isEnabledRoute('POST', '/api/models/keys'), true);
  assert.equal(isEnabledRoute('GET', '/api/models/azure'), true);
  assert.equal(isEnabledRoute('POST', '/api/models/endpoints'), true);
  assert.equal(isEnabledRoute('PUT', '/api/models/selection'), true);
  assert.equal(isEnabledRoute('PUT', '/api/models/backups'), true);
  assert.equal(isEnabledRoute('PUT', '/api/models/routes'), true);
  assert.equal(isEnabledRoute('POST', '/api/models/connections/not-a-uuid/refresh'), false);
  assert.equal(
    isEnabledRoute('DELETE', '/api/models/connections/123e4567-e89b-12d3-a456-426614174000'),
    true,
  );
  assert.equal(
    isEnabledRoute('POST', '/api/models/connections/123e4567-e89b-12d3-a456-426614174000/refresh'),
    true,
  );
  assert.equal(isEnabledRoute('GET', `/api/models/oauth/status/${'a'.repeat(32)}`), true);
  assert.equal(isEnabledRoute('POST', '/api/models/oauth/complete'), true);
  assert.equal(isEnabledRoute('GET', '/api/models/oauth/callback'), true);
  assert.equal(isEnabledRoute('POST', '/api/models/unknown'), false);
  assert.equal(isEnabledRoute('GET', '/api/trust/entries/not-a-uuid/steps'), false);
  assert.equal(isEnabledRoute('GET', '/api/schedules'), true);
  assert.equal(isEnabledRoute('POST', '/api/schedules'), true);
  assert.equal(isEnabledRoute('POST', '/api/schedules/not-a-uuid/run'), false);
  assert.equal(
    isEnabledRoute(
      'POST',
      '/api/schedules/123e4567-e89b-12d3-a456-426614174000/runs/123e4567-e89b-12d3-a456-426614174001/stop',
    ),
    true,
  );
  assert.equal(
    isEnabledRoute('PUT', '/api/schedules/123e4567-e89b-12d3-a456-426614174000/model'),
    true,
  );
  assert.equal(
    isEnabledRoute('DELETE', '/api/schedules/123e4567-e89b-12d3-a456-426614174000'),
    true,
  );
  assert.equal(isEnabledRoute('GET', '/api/schedule-runs'), true);
  assert.equal(isEnabledRoute('POST', '/api/onboarding/profile'), true);
  assert.equal(isEnabledRoute('GET', '/api/onboarding/profile'), false);
  assert.equal(isEnabledRoute('POST', '/api/onboarding/updates-email'), true);
  assert.equal(isEnabledRoute('GET', '/api/onboarding/updates-email'), false);
  assert.equal(isEnabledRoute('GET', '/api/local-files/keep-out'), true);
  assert.equal(isEnabledRoute('DELETE', '/api/local-files/keep-out'), true);
  assert.equal(isEnabledRoute('POST', '/api/local-files/keep-out'), false);
  assert.equal(isEnabledRoute('GET', '/api/local-files/keep-out/other'), false);
  assert.equal(isEnabledRoute('GET', '/api/tasks'), true);
  assert.equal(isEnabledRoute('GET', '/api/tasks/123e4567-e89b-12d3-a456-426614174000'), true);
  assert.equal(
    isEnabledRoute('GET', '/api/tasks/123e4567-e89b-12d3-a456-426614174000/commands'),
    true,
  );
  assert.equal(
    isEnabledRoute('GET', '/api/tasks/123e4567-e89b-12d3-a456-426614174000/schedule-draft'),
    true,
  );
  assert.equal(isEnabledRoute('PATCH', '/api/tasks/123e4567-e89b-12d3-a456-426614174000'), true);
  assert.equal(
    isEnabledRoute('PUT', '/api/tasks/123e4567-e89b-12d3-a456-426614174000/model'),
    true,
  );
  assert.equal(
    isEnabledRoute('POST', '/api/tasks/123e4567-e89b-12d3-a456-426614174000/stop'),
    true,
  );
  assert.equal(isEnabledRoute('GET', '/api/tasks/not-a-uuid'), false);
  assert.equal(
    isEnabledRoute('POST', '/api/tasks/123e4567-e89b-12d3-a456-426614174000/delete'),
    false,
  );
  assert.equal(isEnabledRoute('GET', '/api/channels'), true);
  assert.equal(isEnabledRoute('GET', '/api/channel-settings'), true);
  assert.equal(isEnabledRoute('PUT', '/api/channel-settings/whatsapp'), true);
  assert.equal(isEnabledRoute('POST', '/api/webhooks/whatsapp'), true);
  assert.equal(isEnabledRoute('POST', '/api/webhooks/telegram'), false);
  assert.equal(isEnabledRoute('PUT', '/api/channel-settings/telegram'), false);
  assert.equal(isEnabledRoute('GET', '/api/memory/unknown'), false);
  assert.equal(isEnabledRoute('POST', '/api/desktop/shutdown'), false);
});

function createTestAccountStore(): AccountStore {
  let settings: AccountSettings = {
    theme: 'system',
    onboardingCompleted: false,
    usageData: true,
    traces: false,
    teamBotsNotified: false,
    teamBotsDismissed: false,
  };
  const response = (): SessionResponse => ({
    user: { id: 'local-development', name: 'You', email: null, avatarUrl: null },
    settings: structuredClone(settings),
    capabilities: {
      developer: false,
      turnTraces: false,
      traces: false,
      updatesEmail: false,
    },
  });
  return {
    async initialize() {},
    async read() {
      return response();
    },
    async update(input: AccountUpdate) {
      settings = { ...settings, ...input };
      return response();
    },
  };
}

const createTestServer = (accountStore: AccountStore = createTestAccountStore()) =>
  createServer({
    accountStore,
    authToken,
    initializeSchema: async () => {},
    messageHistoryStore: createTestMessageHistoryStore(),
    appStateReader: async () => ({
      statusCode: 200,
      body: { threadId: 'test-thread', messages: [] },
    }),
  });

function createTestMessageHistoryStore(
  messages: Message[] = [],
  hasMore = false,
): MessageHistoryStore {
  return {
    async list(_query: MessageHistoryQuery): Promise<MessageHistoryPage> {
      return { messages: structuredClone(messages), hasMore };
    },
  };
}

test('GET /api/health reports that the backend is healthy', async () => {
  const app = createTestServer();

  try {
    const response = await app.inject({
      method: 'GET',
      url: '/api/health',
      headers: { host },
    });

    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), { status: 'ok' });
  } finally {
    await app.close();
  }
});

test('access tokens create a private cookie that opens the session', async () => {
  const app = createTestServer();

  try {
    const access = await app.inject({
      method: 'POST',
      url: '/api/access',
      headers: { host },
      payload: { key: authToken },
    });
    assert.equal(access.statusCode, 204);
    assert.match(String(access.headers['set-cookie']), /HttpOnly/);
    assert.match(String(access.headers['set-cookie']), /SameSite=Strict/);

    const cookie = String(access.headers['set-cookie']).split(';')[0];
    const session = await app.inject({
      method: 'GET',
      url: '/api/session',
      headers: { host, cookie },
    });
    assert.equal(session.statusCode, 200);
    assert.equal(session.headers['cache-control'], 'no-store');
    assert.deepEqual(session.json(), {
      user: { id: 'local-development', name: 'You', email: null, avatarUrl: null },
      settings: {
        theme: 'system',
        onboardingCompleted: false,
        usageData: true,
        traces: false,
        teamBotsNotified: false,
        teamBotsDismissed: false,
      },
      capabilities: {
        developer: false,
        turnTraces: false,
        traces: false,
        updatesEmail: false,
      },
    });
  } finally {
    await app.close();
  }
});

test('nod-web can make credentialed CORS requests from its configured local origin', async () => {
  const webOrigin = 'http://127.0.0.1:4310';
  const app = createServer({
    accountStore: createTestAccountStore(),
    authToken,
    initializeSchema: async () => {},
    messageHistoryStore: createTestMessageHistoryStore(),
    fetchImpl: async () =>
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new TextEncoder().encode('data: {"type":"refresh"}\n\n'));
            controller.close();
          },
        }),
        { status: 200, headers: { 'content-type': 'text/event-stream' } },
      ),
    webOrigin,
  });

  try {
    const preflight = await app.inject({
      method: 'OPTIONS',
      url: '/api/session',
      headers: {
        host,
        origin: webOrigin,
        'access-control-request-method': 'GET',
        'access-control-request-headers': 'x-nod-account',
      },
    });
    assert.equal(preflight.statusCode, 204);
    assert.equal(preflight.headers['access-control-allow-origin'], webOrigin);
    assert.equal(preflight.headers['access-control-allow-credentials'], 'true');
    assert.equal(preflight.headers['access-control-allow-headers'], 'Content-Type, X-nod-Account');
    assert.equal(preflight.headers.vary, 'Origin');

    const access = await app.inject({
      method: 'POST',
      url: '/api/access',
      headers: { host, origin: webOrigin },
      payload: { key: authToken },
    });
    assert.equal(access.statusCode, 204);
    assert.equal(access.headers['access-control-allow-origin'], webOrigin);
    assert.equal(access.headers['access-control-allow-credentials'], 'true');
    const cookie = String(access.headers['set-cookie']).split(';')[0];

    const session = await app.inject({
      method: 'GET',
      url: '/api/session',
      headers: { host, origin: webOrigin, cookie },
    });
    assert.equal(session.statusCode, 200);
    assert.equal(session.headers['access-control-allow-origin'], webOrigin);
    assert.equal(session.headers['access-control-allow-credentials'], 'true');

    const events = await app.inject({
      method: 'GET',
      url: '/api/events',
      headers: { host, origin: webOrigin, cookie },
    });
    assert.equal(events.statusCode, 200);
    assert.equal(events.headers['access-control-allow-origin'], webOrigin);
    assert.equal(events.headers['access-control-allow-credentials'], 'true');

    const rejected = await app.inject({
      method: 'OPTIONS',
      url: '/api/session',
      headers: {
        host,
        origin: 'http://attacker.example',
        'access-control-request-method': 'GET',
      },
    });
    assert.equal(rejected.statusCode, 403);
  } finally {
    await app.close();
  }
});

test('non-local web origins require HTTPS and origins cannot include paths', () => {
  assert.throws(
    () =>
      createServer({
        authToken,
        webOrigin: 'http://nod.example',
      }),
    /Backend web origins must be HTTPS/,
  );
  assert.throws(
    () =>
      createServer({
        authToken,
        webOrigin: 'http://127.0.0.1:4310/app',
      }),
    /Backend web origins must be HTTPS, or HTTP on localhost, without paths/,
  );
});

test('unauthenticated requests are rejected and invalid access tokens do not issue cookies', async () => {
  const app = createTestServer();

  try {
    const session = await app.inject({
      method: 'GET',
      url: '/api/session',
      headers: { host },
    });
    assert.equal(session.statusCode, 401);

    const access = await app.inject({
      method: 'POST',
      url: '/api/access',
      headers: { host },
      payload: { key: 'wrong-token' },
    });
    assert.equal(access.statusCode, 401);
    assert.equal(access.headers['set-cookie'], undefined);
  } finally {
    await app.close();
  }
});

test('the backend rejects non-loopback host headers', async () => {
  const app = createTestServer();

  try {
    const response = await app.inject({
      method: 'GET',
      url: '/api/health',
      headers: { host: 'attacker.example' },
    });
    assert.equal(response.statusCode, 403);
  } finally {
    await app.close();
  }
});

test('configured HTTPS frontend origins can use authenticated API routes', async () => {
  const origin = 'https://nod-web.example.test';
  const app = createServer({
    accountStore: createTestAccountStore(),
    authToken,
    initializeSchema: async () => {},
    messageHistoryStore: createTestMessageHistoryStore(),
    webOrigin: origin,
  });

  try {
    const access = await app.inject({
      method: 'POST',
      url: '/api/access',
      headers: { host, origin },
      payload: { key: authToken },
    });
    assert.equal(access.statusCode, 204);
    assert.equal(access.headers['access-control-allow-origin'], origin);
    const cookie = String(access.headers['set-cookie']).split(';')[0];

    const session = await app.inject({
      method: 'GET',
      url: '/api/session',
      headers: { host, origin, cookie },
    });
    assert.equal(session.statusCode, 200);
    assert.equal(session.headers['access-control-allow-origin'], origin);
  } finally {
    await app.close();
  }
});

test('account settings persist in the store and appear in later session reads', async () => {
  const store = createTestAccountStore();
  const app = createTestServer(store);

  try {
    const access = await app.inject({
      method: 'POST',
      url: '/api/access',
      headers: { host },
      payload: { key: authToken },
    });
    const cookie = String(access.headers['set-cookie']).split(';')[0];
    const update = await app.inject({
      method: 'PATCH',
      url: '/api/account',
      headers: { host, cookie },
      payload: { theme: 'dark', usageData: false },
    });
    assert.equal(update.statusCode, 200);
    assert.equal(update.json().settings.theme, 'dark');
    assert.equal(update.json().settings.usageData, false);

    const session = await app.inject({
      method: 'GET',
      url: '/api/session',
      headers: { host, cookie },
    });
    assert.equal(session.json().settings.theme, 'dark');
    assert.equal(session.json().settings.usageData, false);
  } finally {
    await app.close();
  }
});

test('account updates reject unknown settings without changing the saved session', async () => {
  const app = createTestServer();

  try {
    const access = await app.inject({
      method: 'POST',
      url: '/api/access',
      headers: { host },
      payload: { key: authToken },
    });
    const cookie = String(access.headers['set-cookie']).split(';')[0];
    const update = await app.inject({
      method: 'PATCH',
      url: '/api/account',
      headers: { host, cookie },
      payload: { theme: 'dark', isAdmin: true },
    });
    assert.equal(update.statusCode, 400);

    const session = await app.inject({
      method: 'GET',
      url: '/api/session',
      headers: { host, cookie },
    });
    assert.equal(session.json().settings.theme, 'system');
  } finally {
    await app.close();
  }
});

test('GET /api/messages returns a page of history only after access is granted', async () => {
  const messages: Message[] = [
    {
      id: '39a86f25-70cc-4ff7-8578-9569d4bf96cf',
      role: 'user',
      text: 'Bonjour',
      turnId: null,
      createdAt: '2026-12-05T20:00:00.000Z',
      attachments: [],
    },
  ];
  const app = createServer({
    accountStore: createTestAccountStore(),
    authToken,
    initializeSchema: async () => {},
    messageHistoryStore: createTestMessageHistoryStore(messages, true),
  });

  test('GET /api/state proxies Nod conversation state only after access is granted', async () => {
    let reads = 0;
    const app = createServer({
      accountStore: createTestAccountStore(),
      authToken,
      initializeSchema: async () => {},
      appStateReader: async () => {
        reads++;
        return {
          statusCode: 200,
          body: {
            threadId: '23b03b6b-33e7-4566-98a1-41cdb617b92a',
            messages: [],
            turns: [],
            configuration: { llmReady: false },
          },
        };
      },
    });

    try {
      const denied = await app.inject({
        method: 'GET',
        url: '/api/state',
        headers: { host },
      });
      assert.equal(denied.statusCode, 401);
      assert.equal(reads, 0);

      const access = await app.inject({
        method: 'POST',
        url: '/api/access',
        headers: { host },
        payload: { key: authToken },
      });
      const cookie = String(access.headers['set-cookie']).split(';')[0];
      const response = await app.inject({
        method: 'GET',
        url: '/api/state',
        headers: { host, cookie },
      });
      assert.equal(response.statusCode, 200);
      assert.equal(response.json().threadId, '23b03b6b-33e7-4566-98a1-41cdb617b92a');
      assert.deepEqual(response.json().messages, []);
      assert.equal(reads, 1);
    } finally {
      await app.close();
    }
  });

  try {
    const denied = await app.inject({
      method: 'GET',
      url: '/api/messages',
      headers: { host },
    });
    assert.equal(denied.statusCode, 401);

    const access = await app.inject({
      method: 'POST',
      url: '/api/access',
      headers: { host },
      payload: { key: authToken },
    });
    const cookie = String(access.headers['set-cookie']).split(';')[0];
    const response = await app.inject({
      method: 'GET',
      url: '/api/messages?before=2026-12-05T20%3A00%3A00.000Z',
      headers: { host, cookie },
    });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), { messages, hasMore: true });

    const invalid = await app.inject({
      method: 'GET',
      url: '/api/messages?before=not-a-date',
      headers: { host, cookie },
    });
    assert.equal(invalid.statusCode, 400);
  } finally {
    await app.close();
  }
});

test('GET /api/events relays Nod events only after access is granted', async () => {
  let requests = 0;
  const payload = 'data: {"type":"refresh"}\n\n';
  const encoder = new TextEncoder();
  const app = createServer({
    accountStore: createTestAccountStore(),
    authToken,
    initializeSchema: async () => {},
    messageHistoryStore: createTestMessageHistoryStore(),
    fetchImpl: async () => {
      requests++;
      return new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(encoder.encode(payload));
            controller.close();
          },
        }),
        { status: 200, headers: { 'content-type': 'text/event-stream' } },
      );
    },
  });

  try {
    const denied = await app.inject({
      method: 'GET',
      url: '/api/events',
      headers: { host },
    });
    assert.equal(denied.statusCode, 401);
    assert.equal(requests, 0);

    const access = await app.inject({
      method: 'POST',
      url: '/api/access',
      headers: { host },
      payload: { key: authToken },
    });
    const cookie = String(access.headers['set-cookie']).split(';')[0];
    const response = await app.inject({
      method: 'GET',
      url: '/api/events',
      headers: { host, cookie },
    });
    assert.equal(response.statusCode, 200);
    assert.match(String(response.headers['content-type']), /text\/event-stream/);
    assert.equal(response.body, payload);
    assert.equal(requests, 1);
  } finally {
    await app.close();
  }
});

test('POST /api/uploads stores an authenticated file in Nod', async () => {
  const artifact = {
    id: '39a86f25-70cc-4ff7-8578-9569d4bf96cf',
    name: 'hello.txt',
    mimeType: 'text/plain',
    size: 2,
    url: '/api/artifacts/39a86f25-70cc-4ff7-8578-9569d4bf96cf',
  };
  let uploadedFile: Blob | undefined;
  let uploadFilename = '';
  let requests = 0;
  const app = createServer({
    accountStore: createTestAccountStore(),
    authToken,
    initializeSchema: async () => {},
    messageHistoryStore: createTestMessageHistoryStore(),
    fetchImpl: async (input, init) => {
      requests++;
      assert.equal(String(input), 'http://127.0.0.1:4310/api/uploads');
      assert.ok(init?.body instanceof FormData);
      const file = init.body.get('file');
      assert.ok(file instanceof Blob);
      uploadedFile = file;
      if ('name' in file) uploadFilename = String(file.name);
      return new Response(JSON.stringify(artifact), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    },
  });
  const boundary = 'nod-test-boundary';
  const payload = [
    `--${boundary}`,
    'Content-Disposition: form-data; name="file"; filename="hello.txt"',
    'Content-Type: text/plain',
    '',
    'hi',
    `--${boundary}--`,
    '',
  ].join('\r\n');

  try {
    const denied = await app.inject({
      method: 'POST',
      url: '/api/uploads',
      headers: { host, 'content-type': `multipart/form-data; boundary=${boundary}` },
      payload,
    });
    assert.equal(denied.statusCode, 401);
    assert.equal(requests, 0);

    const access = await app.inject({
      method: 'POST',
      url: '/api/access',
      headers: { host },
      payload: { key: authToken },
    });
    const cookie = String(access.headers['set-cookie']).split(';')[0];
    const response = await app.inject({
      method: 'POST',
      url: '/api/uploads',
      headers: { host, cookie, 'content-type': `multipart/form-data; boundary=${boundary}` },
      payload,
    });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), artifact);
    assert.equal(uploadFilename, 'hello.txt');
    assert.equal(await uploadedFile?.text(), 'hi');
    assert.equal(requests, 1);
  } finally {
    await app.close();
  }
});

test('POST /api/uploads/renew validates and renews authenticated attachments', async () => {
  const ids = ['39a86f25-70cc-4ff7-8578-9569d4bf96cf'];
  let renewed: unknown;
  const app = createServer({
    accountStore: createTestAccountStore(),
    authToken,
    initializeSchema: async () => {},
    messageHistoryStore: createTestMessageHistoryStore(),
    fetchImpl: async (input, init) => {
      assert.equal(String(input), 'http://127.0.0.1:4310/api/uploads/renew');
      renewed = JSON.parse(String(init?.body));
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    },
  });

  try {
    const access = await app.inject({
      method: 'POST',
      url: '/api/access',
      headers: { host },
      payload: { key: authToken },
    });
    const cookie = String(access.headers['set-cookie']).split(';')[0];
    const response = await app.inject({
      method: 'POST',
      url: '/api/uploads/renew',
      headers: { host, cookie },
      payload: { ids },
    });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), []);
    assert.deepEqual(renewed, { ids });

    const invalid = await app.inject({
      method: 'POST',
      url: '/api/uploads/renew',
      headers: { host, cookie },
      payload: { ids: ['not-a-uuid'] },
    });
    assert.equal(invalid.statusCode, 400);
  } finally {
    await app.close();
  }
});

test('POST /api/messages/audio validates and forwards authenticated voice messages', async () => {
  const message = JSON.stringify({
    threadId: '23b03b6b-33e7-4566-98a1-41cdb617b92a',
    clientMessageId: '59a22156-09b2-44d1-ae8a-ad3f9743edf0',
    text: '',
    attachmentIds: [],
  });
  let requests = 0;
  let forwardedMessage: string | null = null;
  let forwardedAudio: Blob | undefined;
  const app = createServer({
    accountStore: createTestAccountStore(),
    authToken,
    initializeSchema: async () => {},
    messageHistoryStore: createTestMessageHistoryStore(),
    fetchImpl: async (input, init) => {
      requests++;
      assert.equal(String(input), 'http://127.0.0.1:4310/api/messages/audio');
      assert.ok(init?.body instanceof FormData);
      forwardedMessage = String(init.body.get('message'));
      const file = init.body.get('file');
      assert.ok(file instanceof Blob);
      forwardedAudio = file;
      return new Response(JSON.stringify({ messageId: 'audio-message' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    },
  });
  const boundary = 'nod-audio-boundary';
  const multipartPayload = (mimeType: string) =>
    [
      `--${boundary}`,
      'Content-Disposition: form-data; name="message"',
      '',
      message,
      `--${boundary}`,
      'Content-Disposition: form-data; name="file"; filename="voice.webm"',
      `Content-Type: ${mimeType}`,
      '',
      'voice',
      `--${boundary}--`,
      '',
    ].join('\r\n');

  try {
    const denied = await app.inject({
      method: 'POST',
      url: '/api/messages/audio',
      headers: { host, 'content-type': `multipart/form-data; boundary=${boundary}` },
      payload: multipartPayload('audio/webm'),
    });
    assert.equal(denied.statusCode, 401);
    assert.equal(requests, 0);

    const access = await app.inject({
      method: 'POST',
      url: '/api/access',
      headers: { host },
      payload: { key: authToken },
    });
    const cookie = String(access.headers['set-cookie']).split(';')[0];

    const invalid = await app.inject({
      method: 'POST',
      url: '/api/messages/audio',
      headers: { host, cookie, 'content-type': `multipart/form-data; boundary=${boundary}` },
      payload: multipartPayload('application/octet-stream'),
    });
    assert.equal(invalid.statusCode, 400);
    assert.equal(requests, 0);

    const response = await app.inject({
      method: 'POST',
      url: '/api/messages/audio',
      headers: { host, cookie, 'content-type': `multipart/form-data; boundary=${boundary}` },
      payload: multipartPayload('audio/webm'),
    });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), { messageId: 'audio-message' });
    assert.equal(forwardedMessage, message);
    assert.equal(await forwardedAudio?.text(), 'voice');
    assert.equal(requests, 1);
  } finally {
    await app.close();
  }
});

test('GET /api/artifacts streams Nod bytes and range headers only after access', async () => {
  let requests = 0;
  let range: string | null = null;
  const app = createServer({
    accountStore: createTestAccountStore(),
    authToken,
    initializeSchema: async () => {},
    messageHistoryStore: createTestMessageHistoryStore(),
    fetchImpl: async (input, init) => {
      requests++;
      assert.equal(
        String(input),
        'http://127.0.0.1:4310/api/artifacts/39a86f25-70cc-4ff7-8578-9569d4bf96cf',
      );
      range = new Headers(init?.headers).get('range');
      return new Response(new Uint8Array([1, 2, 3]), {
        status: 206,
        headers: {
          'accept-ranges': 'bytes',
          'content-length': '3',
          'content-range': 'bytes 0-2/10',
          'content-type': 'image/png',
        },
      });
    },
  });

  try {
    const denied = await app.inject({
      method: 'GET',
      url: '/api/artifacts/39a86f25-70cc-4ff7-8578-9569d4bf96cf',
      headers: { host, range: 'bytes=0-2' },
    });
    assert.equal(denied.statusCode, 401);
    assert.equal(requests, 0);

    const access = await app.inject({
      method: 'POST',
      url: '/api/access',
      headers: { host },
      payload: { key: authToken },
    });
    const cookie = String(access.headers['set-cookie']).split(';')[0];
    const response = await app.inject({
      method: 'GET',
      url: '/api/artifacts/39a86f25-70cc-4ff7-8578-9569d4bf96cf',
      headers: { host, cookie, range: 'bytes=0-2' },
    });
    assert.equal(response.statusCode, 206);
    assert.equal(response.headers['content-type'], 'image/png');
    assert.equal(response.headers['content-range'], 'bytes 0-2/10');
    assert.equal(range, 'bytes=0-2');
    assert.deepEqual(response.rawPayload, Buffer.from([1, 2, 3]));
    assert.equal(requests, 1);
  } finally {
    await app.close();
  }
});

test('POST /api/thread/stop proxies the stop request only after access is granted', async () => {
  let stops = 0;
  const app = createServer({
    accountStore: createTestAccountStore(),
    authToken,
    initializeSchema: async () => {},
    messageHistoryStore: createTestMessageHistoryStore(),
    threadStopper: async () => {
      stops++;
      return { statusCode: 200, body: { ok: true } };
    },
  });

  try {
    const denied = await app.inject({
      method: 'POST',
      url: '/api/thread/stop',
      headers: { host },
    });
    assert.equal(denied.statusCode, 401);
    assert.equal(stops, 0);

    const access = await app.inject({
      method: 'POST',
      url: '/api/access',
      headers: { host },
      payload: { key: authToken },
    });
    const cookie = String(access.headers['set-cookie']).split(';')[0];
    const response = await app.inject({
      method: 'POST',
      url: '/api/thread/stop',
      headers: { host, cookie },
    });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), { ok: true });
    assert.equal(stops, 1);
  } finally {
    await app.close();
  }
});

test('POST /api/conversation/reset validates and forwards authenticated reset requests', async () => {
  let resets: unknown[] = [];
  const app = createServer({
    accountStore: createTestAccountStore(),
    authToken,
    initializeSchema: async () => {},
    messageHistoryStore: createTestMessageHistoryStore(),
    conversationResetter: async (input) => {
      resets.push(input);
      return { statusCode: 200, body: { ok: true, threadId: 'new-thread' } };
    },
  });

  try {
    const denied = await app.inject({
      method: 'POST',
      url: '/api/conversation/reset',
      headers: { host },
      payload: { threadId: '23b03b6b-33e7-4566-98a1-41cdb617b92a' },
    });
    assert.equal(denied.statusCode, 401);
    assert.equal(resets.length, 0);

    const access = await app.inject({
      method: 'POST',
      url: '/api/access',
      headers: { host },
      payload: { key: authToken },
    });
    const cookie = String(access.headers['set-cookie']).split(';')[0];
    const response = await app.inject({
      method: 'POST',
      url: '/api/conversation/reset',
      headers: { host, cookie },
      payload: { threadId: '23b03b6b-33e7-4566-98a1-41cdb617b92a' },
    });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), { ok: true, threadId: 'new-thread' });
    assert.deepEqual(resets, [{ threadId: '23b03b6b-33e7-4566-98a1-41cdb617b92a' }]);

    const invalid = await app.inject({
      method: 'POST',
      url: '/api/conversation/reset',
      headers: { host, cookie },
      payload: { threadId: 'not-a-uuid', forget: true },
    });
    assert.equal(invalid.statusCode, 400);
    assert.equal(resets.length, 1);
  } finally {
    await app.close();
  }
});

test('POST /api/conversation/restart-context validates and forwards authenticated requests', async () => {
  const restarts: unknown[] = [];
  const app = createServer({
    accountStore: createTestAccountStore(),
    authToken,
    initializeSchema: async () => {},
    messageHistoryStore: createTestMessageHistoryStore(),
    conversationContextRestarter: async (input) => {
      restarts.push(input);
      return { statusCode: 200, body: { ok: true } };
    },
  });
  const input = {
    threadId: '23b03b6b-33e7-4566-98a1-41cdb617b92a',
    turnId: '59a22156-09b2-44d1-ae8a-ad3f9743edf0',
  };

  try {
    const denied = await app.inject({
      method: 'POST',
      url: '/api/conversation/restart-context',
      headers: { host },
      payload: input,
    });
    assert.equal(denied.statusCode, 401);
    assert.equal(restarts.length, 0);

    const access = await app.inject({
      method: 'POST',
      url: '/api/access',
      headers: { host },
      payload: { key: authToken },
    });
    const cookie = String(access.headers['set-cookie']).split(';')[0];
    const response = await app.inject({
      method: 'POST',
      url: '/api/conversation/restart-context',
      headers: { host, cookie },
      payload: input,
    });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), { ok: true });
    assert.deepEqual(restarts, [input]);

    const invalid = await app.inject({
      method: 'POST',
      url: '/api/conversation/restart-context',
      headers: { host, cookie },
      payload: { ...input, turnId: 'not-a-uuid' },
    });
    assert.equal(invalid.statusCode, 400);
    assert.equal(restarts.length, 1);
  } finally {
    await app.close();
  }
});

test('GET /api/messages/search validates and forwards authenticated search queries', async () => {
  const searches: string[] = [];
  const results = [{ id: 'message-1', snippet: 'Une facture' }];
  const app = createServer({
    accountStore: createTestAccountStore(),
    authToken,
    initializeSchema: async () => {},
    messageHistoryStore: createTestMessageHistoryStore(),
    messageSearchReader: async (query) => {
      searches.push(query);
      return { statusCode: 200, body: results };
    },
  });

  try {
    const denied = await app.inject({
      method: 'GET',
      url: '/api/messages/search?q=facture',
      headers: { host },
    });
    assert.equal(denied.statusCode, 401);
    assert.equal(searches.length, 0);

    const access = await app.inject({
      method: 'POST',
      url: '/api/access',
      headers: { host },
      payload: { key: authToken },
    });
    const cookie = String(access.headers['set-cookie']).split(';')[0];
    const response = await app.inject({
      method: 'GET',
      url: '/api/messages/search?q=%20facture%20',
      headers: { host, cookie },
    });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), results);
    assert.deepEqual(searches, ['facture']);

    const invalid = await app.inject({
      method: 'GET',
      url: '/api/messages/search?q=%20',
      headers: { host, cookie },
    });
    assert.equal(invalid.statusCode, 400);
    assert.equal(searches.length, 1);
  } finally {
    await app.close();
  }
});

test('GET /api/messages/around proxies validated message IDs only after access', async () => {
  const messageId = '39a86f25-70cc-4ff7-8578-9569d4bf96cf';
  let reads = 0;
  const nearby = [{ id: messageId, text: 'Bonjour' }];
  const app = createServer({
    accountStore: createTestAccountStore(),
    authToken,
    initializeSchema: async () => {},
    messageHistoryStore: createTestMessageHistoryStore(),
    messageAroundReader: async (id) => {
      reads++;
      assert.equal(id, messageId);
      return { statusCode: 200, body: nearby };
    },
  });

  try {
    const denied = await app.inject({
      method: 'GET',
      url: `/api/messages/around/${messageId}`,
      headers: { host },
    });
    assert.equal(denied.statusCode, 401);
    assert.equal(reads, 0);

    const access = await app.inject({
      method: 'POST',
      url: '/api/access',
      headers: { host },
      payload: { key: authToken },
    });
    const cookie = String(access.headers['set-cookie']).split(';')[0];
    const response = await app.inject({
      method: 'GET',
      url: `/api/messages/around/${messageId}`,
      headers: { host, cookie },
    });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), nearby);
    assert.equal(reads, 1);

    const invalid = await app.inject({
      method: 'GET',
      url: '/api/messages/around/not-a-uuid',
      headers: { host, cookie },
    });
    assert.equal(invalid.statusCode, 400);
    assert.equal(reads, 1);
  } finally {
    await app.close();
  }
});

test('POST /api/messages forwards a valid text message and returns Nod response', async () => {
  let submitted: unknown;
  const submitMessage = async (input: { text: string; threadId?: string }) => {
    submitted = input;
    return {
      statusCode: 200,
      body: {
        threadId: '23b03b6b-33e7-4566-98a1-41cdb617b92a',
        turnId: '59a22156-09b2-44d1-ae8a-ad3f9743edf0',
        messageId: '22011134-1b7b-4be5-8910-bf6ea0e763a7',
      },
    };
  };
  const app = createServer({
    accountStore: createTestAccountStore(),
    authToken,
    initializeSchema: async () => {},
    messageHistoryStore: createTestMessageHistoryStore(),
    messageSubmitter: submitMessage,
  });

  try {
    const denied = await app.inject({
      method: 'POST',
      url: '/api/messages',
      headers: { host },
      payload: { text: 'Bonjour' },
    });
    assert.equal(denied.statusCode, 401);

    const access = await app.inject({
      method: 'POST',
      url: '/api/access',
      headers: { host },
      payload: { key: authToken },
    });
    const cookie = String(access.headers['set-cookie']).split(';')[0];
    const response = await app.inject({
      method: 'POST',
      url: '/api/messages',
      headers: { host, cookie },
      payload: {
        text: 'Bonjour',
        threadId: '23b03b6b-33e7-4566-98a1-41cdb617b92a',
        clientMessageId: 'f640708a-24b1-4bdb-b52c-a77253842d00',
        chatClearedAt: null,
        attachmentIds: [],
        replyToMessageId: '39a86f25-70cc-4ff7-8578-9569d4bf96cf',
        replyQuote: 'Citation',
        seenMessageId: '22011134-1b7b-4be5-8910-bf6ea0e763a7',
        questionAnswer: { custom: true },
      },
    });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(submitted, {
      text: 'Bonjour',
      threadId: '23b03b6b-33e7-4566-98a1-41cdb617b92a',
      clientMessageId: 'f640708a-24b1-4bdb-b52c-a77253842d00',
      chatClearedAt: null,
      attachmentIds: [],
      replyToMessageId: '39a86f25-70cc-4ff7-8578-9569d4bf96cf',
      replyQuote: 'Citation',
      seenMessageId: '22011134-1b7b-4be5-8910-bf6ea0e763a7',
      questionAnswer: { custom: true },
    });
    assert.deepEqual(response.json(), {
      threadId: '23b03b6b-33e7-4566-98a1-41cdb617b92a',
      turnId: '59a22156-09b2-44d1-ae8a-ad3f9743edf0',
      messageId: '22011134-1b7b-4be5-8910-bf6ea0e763a7',
    });
  } finally {
    await app.close();
  }
});

test('POST /api/messages accepts an attachment without text', async () => {
  const attachmentId = '39a86f25-70cc-4ff7-8578-9569d4bf96cf';
  let submitted: unknown;
  const app = createServer({
    accountStore: createTestAccountStore(),
    authToken,
    initializeSchema: async () => {},
    messageHistoryStore: createTestMessageHistoryStore(),
    messageSubmitter: async (input) => {
      submitted = input;
      return { statusCode: 200, body: { ok: true } };
    },
  });

  try {
    const access = await app.inject({
      method: 'POST',
      url: '/api/access',
      headers: { host },
      payload: { key: authToken },
    });
    const cookie = String(access.headers['set-cookie']).split(';')[0];
    const response = await app.inject({
      method: 'POST',
      url: '/api/messages',
      headers: { host, cookie },
      payload: { text: '', attachmentIds: [attachmentId] },
    });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(submitted, { text: '', attachmentIds: [attachmentId] });
  } finally {
    await app.close();
  }
});

test('POST /api/messages rejects blank text and unsupported fields', async () => {
  let submitted = false;
  const app = createServer({
    accountStore: createTestAccountStore(),
    authToken,
    initializeSchema: async () => {},
    messageHistoryStore: createTestMessageHistoryStore(),
    messageSubmitter: async () => {
      submitted = true;
      return { statusCode: 200, body: {} };
    },
  });

  try {
    const access = await app.inject({
      method: 'POST',
      url: '/api/access',
      headers: { host },
      payload: { key: authToken },
    });
    const cookie = String(access.headers['set-cookie']).split(';')[0];
    for (const payload of [
      { text: '   ' },
      { text: 'Bonjour', attachmentIds: ['not-a-uuid'] },
      { text: 'Bonjour', unknown: true },
      { text: 'Réponse', questionAnswer: { custom: true } },
      {
        text: 'Oui',
        replyToMessageId: '39a86f25-70cc-4ff7-8578-9569d4bf96cf',
        approvalAnswer: {
          approvalId: '22011134-1b7b-4be5-8910-bf6ea0e763a7',
          approved: true,
        },
        attachmentIds: ['39a86f25-70cc-4ff7-8578-9569d4bf96cf'],
      },
      {
        text: 'Choisi',
        replyToMessageId: '39a86f25-70cc-4ff7-8578-9569d4bf96cf',
        cardChoice: true,
        verificationRequestId: '22011134-1b7b-4be5-8910-bf6ea0e763a7',
      },
    ]) {
      const response = await app.inject({
        method: 'POST',
        url: '/api/messages',
        headers: { host, cookie },
        payload,
      });
      assert.equal(response.statusCode, 400);
    }
    assert.equal(submitted, false);
  } finally {
    await app.close();
  }
});
