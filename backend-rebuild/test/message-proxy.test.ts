import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createNodApiClient,
  MessageProxyError,
  type MessageSubmissionInput,
} from '../src/message-proxy.js';

const authToken = 'A'.repeat(43);
const response = {
  threadId: '23b03b6b-33e7-4566-98a1-41cdb617b92a',
  turnId: '59a22156-09b2-44d1-ae8a-ad3f9743edf0',
  messageId: '22011134-1b7b-4be5-8910-bf6ea0e763a7',
};

test('Nod API client forwards text with bearer auth and preserves Nod response', async () => {
  let requestUrl = '';
  let requestInit: RequestInit | undefined;
  const fetchImpl: typeof fetch = async (input, init) => {
    requestUrl = String(input);
    requestInit = init;
    return new Response(JSON.stringify(response), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  };
  const api = createNodApiClient({
    authToken,
    backendUrl: 'http://127.0.0.1:4310',
    port: 4311,
    fetchImpl,
  });
  const input: MessageSubmissionInput = {
    text: 'Bonjour',
    replyToMessageId: '39a86f25-70cc-4ff7-8578-9569d4bf96cf',
    replyQuote: 'Citation',
    questionAnswer: { custom: true },
  };

  const result = await api.submitMessage(input);

  assert.equal(requestUrl, 'http://127.0.0.1:4310/api/messages');
  assert.equal(new Headers(requestInit?.headers).get('authorization'), `Bearer ${authToken}`);
  assert.deepEqual(JSON.parse(String(requestInit?.body)), input);
  assert.equal(result.statusCode, 200);
  assert.deepEqual(result.body, response);
});

test('message submitter only accepts a distinct loopback backend origin', () => {
  for (const backendUrl of ['https://example.com', 'http://127.0.0.1:4311']) {
    assert.throws(
      () =>
        createNodApiClient({
          authToken,
          backendUrl,
          port: 4311,
        }),
      /loopback|must not point to this backend/,
    );
  }
});

test('message submitter reports connection failures clearly', async () => {
  const api = createNodApiClient({
    authToken,
    backendUrl: 'http://127.0.0.1:4310',
    port: 4311,
    fetchImpl: async () => {
      throw new Error('connection refused');
    },
  });

  await assert.rejects(api.submitMessage({ text: 'Bonjour' }), MessageProxyError);
});

test('Nod API client reads the existing conversation state without changing its shape', async () => {
  let requestUrl = '';
  let requestMethod = '';
  const state = { threadId: 'thread-1', messages: [{ text: 'Bonjour' }] };
  const fetchImpl: typeof fetch = async (input, init) => {
    requestUrl = String(input);
    requestMethod = init?.method ?? 'GET';
    return new Response(JSON.stringify(state), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  };
  const api = createNodApiClient({
    authToken,
    backendUrl: 'http://127.0.0.1:4310',
    port: 4311,
    fetchImpl,
  });

  const result = await api.readAppState();

  assert.equal(requestUrl, 'http://127.0.0.1:4310/api/state');
  assert.equal(requestMethod, 'GET');
  assert.deepEqual(result, { statusCode: 200, body: state });
});

test('Nod API client searches messages using an authenticated encoded query', async () => {
  let requestUrl = '';
  let requestInit: RequestInit | undefined;
  const results = [{ id: 'message-1', snippet: 'Une facture' }];
  const api = createNodApiClient({
    authToken,
    backendUrl: 'http://127.0.0.1:4310',
    port: 4311,
    fetchImpl: async (input, init) => {
      requestUrl = String(input);
      requestInit = init;
      return new Response(JSON.stringify(results), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    },
  });

  assert.deepEqual(await api.searchMessages('facture client'), {
    statusCode: 200,
    body: results,
  });
  assert.equal(requestUrl, 'http://127.0.0.1:4310/api/messages/search?q=facture%20client');
  assert.equal(new Headers(requestInit?.headers).get('authorization'), `Bearer ${authToken}`);
});

test('Nod API client reads messages around a target message', async () => {
  let requestUrl = '';
  let requestInit: RequestInit | undefined;
  const api = createNodApiClient({
    authToken,
    backendUrl: 'http://127.0.0.1:4310',
    port: 4311,
    fetchImpl: async (input, init) => {
      requestUrl = String(input);
      requestInit = init;
      return new Response(JSON.stringify([{ id: 'target' }]), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    },
  });

  assert.deepEqual(await api.readMessagesAround('39a86f25-70cc-4ff7-8578-9569d4bf96cf'), {
    statusCode: 200,
    body: [{ id: 'target' }],
  });
  assert.equal(
    requestUrl,
    'http://127.0.0.1:4310/api/messages/around/39a86f25-70cc-4ff7-8578-9569d4bf96cf',
  );
  assert.equal(new Headers(requestInit?.headers).get('authorization'), `Bearer ${authToken}`);
});

test('Nod API client forwards a request to stop the active thread', async () => {
  let requestUrl = '';
  let requestInit: RequestInit | undefined;
  const api = createNodApiClient({
    authToken,
    backendUrl: 'http://127.0.0.1:4310',
    port: 4311,
    fetchImpl: async (input, init) => {
      requestUrl = String(input);
      requestInit = init;
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    },
  });

  assert.deepEqual(await api.stopThread(), { statusCode: 200, body: { ok: true } });
  assert.equal(requestUrl, 'http://127.0.0.1:4310/api/thread/stop');
  assert.equal(requestInit?.method, 'POST');
  assert.equal(new Headers(requestInit?.headers).get('authorization'), `Bearer ${authToken}`);
});

test('Nod API client forwards conversation resets without changing their options', async () => {
  let requestUrl = '';
  let requestInit: RequestInit | undefined;
  const api = createNodApiClient({
    authToken,
    backendUrl: 'http://127.0.0.1:4310',
    port: 4311,
    fetchImpl: async (input, init) => {
      requestUrl = String(input);
      requestInit = init;
      return new Response(JSON.stringify({ ok: true, threadId: 'new-thread' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    },
  });
  const input = {
    threadId: '23b03b6b-33e7-4566-98a1-41cdb617b92a',
    forget: true,
  };

  assert.deepEqual(await api.resetConversation(input), {
    statusCode: 200,
    body: { ok: true, threadId: 'new-thread' },
  });
  assert.equal(requestUrl, 'http://127.0.0.1:4310/api/conversation/reset');
  assert.equal(requestInit?.method, 'POST');
  assert.equal(new Headers(requestInit?.headers).get('authorization'), `Bearer ${authToken}`);
  assert.deepEqual(JSON.parse(String(requestInit?.body)), input);
});

test('Nod API client forwards conversation context restarts without changing their input', async () => {
  let requestUrl = '';
  let requestInit: RequestInit | undefined;
  const api = createNodApiClient({
    authToken,
    backendUrl: 'http://127.0.0.1:4310',
    port: 4311,
    fetchImpl: async (input, init) => {
      requestUrl = String(input);
      requestInit = init;
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    },
  });
  const input = {
    threadId: '23b03b6b-33e7-4566-98a1-41cdb617b92a',
    turnId: '59a22156-09b2-44d1-ae8a-ad3f9743edf0',
  };

  assert.deepEqual(await api.restartContext(input), { statusCode: 200, body: { ok: true } });
  assert.equal(requestUrl, 'http://127.0.0.1:4310/api/conversation/restart-context');
  assert.equal(requestInit?.method, 'POST');
  assert.equal(new Headers(requestInit?.headers).get('authorization'), `Bearer ${authToken}`);
  assert.deepEqual(JSON.parse(String(requestInit?.body)), input);
});

test('Nod API client uploads files and renews pending attachments', async () => {
  const requests: Array<{ url: string; init?: RequestInit }> = [];
  const api = createNodApiClient({
    authToken,
    backendUrl: 'http://127.0.0.1:4310',
    port: 4311,
    fetchImpl: async (input, init) => {
      requests.push({ url: String(input), init });
      return new Response(JSON.stringify([{ id: '39a86f25-70cc-4ff7-8578-9569d4bf96cf' }]), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    },
  });

  const uploaded = await api.uploadFile(new Uint8Array([104, 105]), 'hello.txt', 'text/plain');
  assert.equal(uploaded.statusCode, 200);
  assert.equal(requests[0]?.url, 'http://127.0.0.1:4310/api/uploads');
  assert.equal(requests[0]?.init?.method, 'POST');
  assert.equal(new Headers(requests[0]?.init?.headers).get('authorization'), `Bearer ${authToken}`);
  const form = requests[0]?.init?.body;
  assert.ok(form instanceof FormData);
  const file = form.get('file');
  assert.ok(file instanceof Blob);
  assert.equal(file.type, 'text/plain');
  assert.equal(await file.text(), 'hi');

  const ids = ['39a86f25-70cc-4ff7-8578-9569d4bf96cf'];
  const renewed = await api.renewUploads(ids);
  assert.equal(renewed.statusCode, 200);
  assert.equal(requests[1]?.url, 'http://127.0.0.1:4310/api/uploads/renew');
  assert.equal(requests[1]?.init?.method, 'POST');
  assert.deepEqual(JSON.parse(String(requests[1]?.init?.body)), { ids });
});

test('Nod API client forwards voice messages as multipart data', async () => {
  let requestUrl = '';
  let requestInit: RequestInit | undefined;
  const api = createNodApiClient({
    authToken,
    backendUrl: 'http://127.0.0.1:4310',
    port: 4311,
    fetchImpl: async (input, init) => {
      requestUrl = String(input);
      requestInit = init;
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    },
  });
  const message = JSON.stringify({
    threadId: '23b03b6b-33e7-4566-98a1-41cdb617b92a',
    clientMessageId: '59a22156-09b2-44d1-ae8a-ad3f9743edf0',
    text: '',
  });

  assert.deepEqual(
    await api.submitAudioMessage(
      new Uint8Array([118, 111, 105, 99, 101]),
      'voice.webm',
      'audio/webm',
      message,
    ),
    { statusCode: 200, body: { ok: true } },
  );
  assert.equal(requestUrl, 'http://127.0.0.1:4310/api/messages/audio');
  assert.equal(requestInit?.method, 'POST');
  assert.equal(new Headers(requestInit?.headers).get('authorization'), `Bearer ${authToken}`);
  assert.ok(requestInit?.body instanceof FormData);
  const form = requestInit.body;
  assert.equal(form.get('message'), message);
  const file = form.get('file');
  assert.ok(file instanceof Blob);
  assert.equal(file.type, 'audio/webm');
  assert.equal(await file.text(), 'voice');
});

test('Nod API client reads artifacts with the requested byte range', async () => {
  let requestUrl = '';
  let requestHeaders: Headers | undefined;
  const api = createNodApiClient({
    authToken,
    backendUrl: 'http://127.0.0.1:4310',
    port: 4311,
    fetchImpl: async (input, init) => {
      requestUrl = String(input);
      requestHeaders = new Headers(init?.headers);
      return new Response(new Uint8Array([1, 2, 3]), {
        status: 206,
        headers: { 'content-range': 'bytes 0-2/10', 'content-type': 'image/png' },
      });
    },
  });

  const response = await api.readArtifact('39a86f25-70cc-4ff7-8578-9569d4bf96cf', 'bytes=0-2');

  assert.equal(
    requestUrl,
    'http://127.0.0.1:4310/api/artifacts/39a86f25-70cc-4ff7-8578-9569d4bf96cf',
  );
  assert.equal(requestHeaders?.get('authorization'), `Bearer ${authToken}`);
  assert.equal(requestHeaders?.get('range'), 'bytes=0-2');
  assert.equal(response.status, 206);
  assert.equal(response.headers.get('content-range'), 'bytes 0-2/10');
});

test('Nod API client opens an authenticated event stream', async () => {
  let requestUrl = '';
  let requestInit: RequestInit | undefined;
  const body = new ReadableStream<Uint8Array>();
  const api = createNodApiClient({
    authToken,
    backendUrl: 'http://127.0.0.1:4310',
    port: 4311,
    fetchImpl: async (input, init) => {
      requestUrl = String(input);
      requestInit = init;
      return new Response(body, {
        status: 200,
        headers: { 'content-type': 'text/event-stream' },
      });
    },
  });
  const signal = new AbortController().signal;

  assert.equal(await api.openEvents(signal), body);
  assert.equal(requestUrl, 'http://127.0.0.1:4310/api/events');
  assert.equal(new Headers(requestInit?.headers).get('authorization'), `Bearer ${authToken}`);
  assert.equal(new Headers(requestInit?.headers).get('accept'), 'text/event-stream');
  assert.equal(requestInit?.signal, signal);
});
