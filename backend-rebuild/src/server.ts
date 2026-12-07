import 'dotenv/config';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import Fastify from 'fastify';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import { z } from 'zod';
import { fileBytes } from '../../src/shared/files.ts';
import { initializeDatabase, pool } from '../../src/server/db.ts';
import { ownerId } from '../../src/server/config.ts';
import { registerAccess } from './access.js';
import { createAccountStore, type AccountStore } from './account-store.js';
import type { AccountUpdate } from '../../src/shared/account.ts';
import {
  createMessageHistoryStore,
  messageHistoryQuery,
  type MessageHistoryStore,
} from './message-history.js';
import {
  createNodApiClient,
  type ConversationResetInput,
  type LegacyApiResponse,
  MessageProxyError,
  messageSubmissionInput,
  type MessageSubmissionInput,
  type RestartContextInput,
} from './message-proxy.js';

const tokenPattern = /^[A-Za-z0-9_-]{43,}$/;
const loopbackHosts = new Set(['localhost', '127.0.0.1', '::1']);
const accountUpdate = z
  .object({
    theme: z.enum(['system', 'light', 'dark']).optional(),
    onboardingCompleted: z.literal(true).optional(),
    usageData: z.boolean().optional(),
    traces: z.boolean().optional(),
    teamBotsNotified: z.literal(true).optional(),
    teamBotsDismissed: z.literal(true).optional(),
  })
  .strict();

const audioMessageEnvelope = z
  .object({ clientMessageId: z.uuid(), threadId: z.uuid() })
  .passthrough();

const audioFileLimit = 25 * 1024 * 1024;

function localWebOrigins(value: string | undefined) {
  if (value === undefined) return [];

  const origins = value.split(',').map((origin) => origin.trim());
  if (origins.some((origin) => !origin))
    throw new Error('NOD_WEB_ORIGIN must contain local HTTP(S) origins.');

  return [
    ...new Set(
      origins.map((origin) => {
        let url: URL;
        try {
          url = new URL(origin);
        } catch {
          throw new Error('NOD_WEB_ORIGIN must contain local HTTP(S) origins.');
        }
        if (
          !['http:', 'https:'].includes(url.protocol) ||
          (url.protocol === 'http:' &&
            !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname.toLowerCase())) ||
          url.username ||
          url.password ||
          url.pathname !== '/' ||
          url.search ||
          url.hash
        )
          throw new Error(
            'Backend web origins must be HTTPS, or HTTP on localhost, without paths.',
          );
        return url.origin;
      }),
    ),
  ];
}

function nodeStream(stream: ReadableStream<Uint8Array>) {
  async function* chunks() {
    for await (const chunk of stream) yield Buffer.from(chunk);
  }
  return Readable.from(chunks());
}

export function createServer(
  options: {
    accountStore?: AccountStore;
    initializeSchema?: () => Promise<void>;
    messageHistoryStore?: MessageHistoryStore;
    messageSearchReader?: (query: string) => Promise<LegacyApiResponse>;
    messageAroundReader?: (id: string) => Promise<LegacyApiResponse>;
    messageSubmitter?: (input: MessageSubmissionInput) => Promise<LegacyApiResponse>;
    threadStopper?: () => Promise<LegacyApiResponse>;
    conversationResetter?: (input: ConversationResetInput) => Promise<LegacyApiResponse>;
    conversationContextRestarter?: (input: RestartContextInput) => Promise<LegacyApiResponse>;
    appStateReader?: () => Promise<LegacyApiResponse>;
    authToken?: string;
    webOrigin?: string;
    legacyBackendUrl?: string;
    fetchImpl?: typeof fetch;
    host?: string;
    port?: number;
  } = {},
) {
  const authToken = options.authToken ?? process.env.NOD_AUTH_TOKEN;
  const host = options.host ?? process.env.HOST ?? '127.0.0.1';
  const port = options.port ?? Number(process.env.PORT ?? 4311);

  if (!authToken || !tokenPattern.test(authToken))
    throw new Error('NOD_AUTH_TOKEN must contain at least 43 URL-safe characters.');
  if (!loopbackHosts.has(host))
    throw new Error('HOST must be localhost, 127.0.0.1 or ::1 for this backend version.');
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error('PORT must be an integer between 1 and 65535.');

  const webOrigins = localWebOrigins(options.webOrigin ?? process.env.BACKEND_WEB_ORIGIN);
  const accountStore = options.accountStore ?? createAccountStore(pool);
  const messageHistoryStore =
    options.messageHistoryStore ?? createMessageHistoryStore(pool, ownerId);
  const legacyApi = createNodApiClient({
    authToken,
    backendUrl:
      options.legacyBackendUrl ?? process.env.NOD_LEGACY_BACKEND_URL ?? 'http://127.0.0.1:4310',
    port,
    fetchImpl: options.fetchImpl,
  });
  const messageSubmitter = options.messageSubmitter ?? legacyApi.submitMessage;
  const threadStopper = options.threadStopper ?? legacyApi.stopThread;
  const conversationResetter = options.conversationResetter ?? legacyApi.resetConversation;
  const conversationContextRestarter =
    options.conversationContextRestarter ?? legacyApi.restartContext;
  const appStateReader = options.appStateReader ?? legacyApi.readAppState;
  const messageSearchReader = options.messageSearchReader ?? legacyApi.searchMessages;
  const messageAroundReader = options.messageAroundReader ?? legacyApi.readMessagesAround;

  const app = Fastify({ logger: true });
  void app.register(rateLimit, { global: false });
  void app.register(multipart, {
    limits: { fileSize: fileBytes, files: 1, fields: 0 },
  });

  app.addHook('onReady', async () => {
    await (options.initializeSchema ?? initializeDatabase)();
    await accountStore.initialize();
  });
  app.addHook('onClose', async () => {
    await accountStore.close?.();
  });

  registerAccess(app, {
    key: authToken,
    port,
    secureCookies: process.env.NODE_ENV === 'production',
    webOrigins,
  });
  app.get('/api/health', async () => ({ status: 'ok' as const }));
  app.get('/api/session', async (_request, reply) => {
    reply.header('cache-control', 'no-store');
    return accountStore.read();
  });
  app.get('/api/state', async (request, reply) => {
    try {
      const result = await appStateReader();
      return reply.code(result.statusCode).send(result.body);
    } catch (error) {
      if (!(error instanceof MessageProxyError)) throw error;
      request.log.error({ err: error }, 'Could not read conversation state from Nod.');
      return reply.code(502).send({ error: error.message });
    }
  });
  app.get('/api/messages/search', async (request, reply) => {
    const parsed = z.object({ q: z.string().trim().min(1).max(200) }).safeParse(request.query);
    if (!parsed.success) return reply.code(400).send({ error: 'Invalid message search query.' });
    try {
      const result = await messageSearchReader(parsed.data.q);
      return reply.code(result.statusCode).send(result.body);
    } catch (error) {
      if (!(error instanceof MessageProxyError)) throw error;
      request.log.error({ err: error }, 'Could not search Nod conversation messages.');
      return reply.code(502).send({ error: error.message });
    }
  });
  app.get<{ Params: { id: string } }>('/api/messages/around/:id', async (request, reply) => {
    const parsed = z.object({ id: z.uuid() }).safeParse(request.params);
    if (!parsed.success) return reply.code(400).send({ error: 'Invalid message ID.' });
    try {
      const result = await messageAroundReader(parsed.data.id);
      return reply.code(result.statusCode).send(result.body);
    } catch (error) {
      if (!(error instanceof MessageProxyError)) throw error;
      request.log.error({ err: error }, 'Could not read conversation messages around the target.');
      return reply.code(502).send({ error: error.message });
    }
  });
  app.post('/api/thread/stop', async (request, reply) => {
    try {
      const result = await threadStopper();
      return reply.code(result.statusCode).send(result.body);
    } catch (error) {
      if (!(error instanceof MessageProxyError)) throw error;
      request.log.error({ err: error }, 'Could not stop the active Nod thread.');
      return reply.code(502).send({ error: error.message });
    }
  });
  app.post('/api/conversation/reset', async (request, reply) => {
    const parsed = z
      .object({ threadId: z.uuid(), forget: z.boolean().optional() })
      .strict()
      .safeParse(request.body);
    if (!parsed.success)
      return reply.code(400).send({ error: 'Invalid conversation reset request.' });
    try {
      const result = await conversationResetter(parsed.data);
      return reply.code(result.statusCode).send(result.body);
    } catch (error) {
      if (!(error instanceof MessageProxyError)) throw error;
      request.log.error({ err: error }, 'Could not reset the Nod conversation.');
      return reply.code(502).send({ error: error.message });
    }
  });
  app.post('/api/conversation/restart-context', async (request, reply) => {
    const parsed = z
      .object({ threadId: z.uuid(), turnId: z.uuid() })
      .strict()
      .safeParse(request.body);
    if (!parsed.success)
      return reply.code(400).send({ error: 'Invalid conversation context restart request.' });
    try {
      const result = await conversationContextRestarter(parsed.data);
      return reply.code(result.statusCode).send(result.body);
    } catch (error) {
      if (!(error instanceof MessageProxyError)) throw error;
      request.log.error({ err: error }, 'Could not restart the Nod conversation context.');
      return reply.code(502).send({ error: error.message });
    }
  });
  app.get('/api/events', async (request, reply) => {
    const controller = new AbortController();
    const abortUpstream = () => controller.abort();
    reply.raw.once('close', abortUpstream);

    try {
      const stream = await legacyApi.openEvents(controller.signal);
      if (controller.signal.aborted || reply.raw.destroyed) return;

      reply.hijack();
      reply.raw.writeHead(200, {
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy': "frame-ancestors 'none'",
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-store',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      try {
        await pipeline(nodeStream(stream), reply.raw);
      } catch (error) {
        if (!controller.signal.aborted) {
          request.log.error({ err: error }, 'Nod event stream ended unexpectedly.');
          reply.raw.destroy(error instanceof Error ? error : undefined);
        }
      }
    } catch (error) {
      if (controller.signal.aborted || reply.raw.destroyed) return;
      if (!(error instanceof MessageProxyError)) throw error;
      request.log.error({ err: error }, 'Could not open Nod event stream.');
      return reply.code(502).send({ error: error.message });
    } finally {
      reply.raw.off('close', abortUpstream);
    }
  });
  app.post('/api/uploads', async (request, reply) => {
    const file = await request.file({ limits: { fileSize: fileBytes, files: 1, fields: 0 } });
    if (!file) return reply.code(400).send({ error: 'Choose a file to upload.' });

    const bytes = await file.toBuffer();
    if (file.file.truncated || bytes.length === 0)
      return reply.code(400).send({ error: 'Choose a non-empty file within the size limit.' });

    try {
      const result = await legacyApi.uploadFile(bytes, file.filename, file.mimetype);
      return reply.code(result.statusCode).send(result.body);
    } catch (error) {
      if (!(error instanceof MessageProxyError)) throw error;
      request.log.error({ err: error }, 'Could not upload an attachment to Nod.');
      return reply.code(502).send({ error: error.message });
    }
  });
  app.post('/api/uploads/renew', async (request, reply) => {
    const parsed = z
      .object({ ids: z.array(z.uuid()).max(100) })
      .strict()
      .safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'Invalid attachment IDs.' });
    try {
      const result = await legacyApi.renewUploads(parsed.data.ids);
      return reply.code(result.statusCode).send(result.body);
    } catch (error) {
      if (!(error instanceof MessageProxyError)) throw error;
      request.log.error({ err: error }, 'Could not renew Nod attachments.');
      return reply.code(502).send({ error: error.message });
    }
  });
  app.post(
    '/api/messages/audio',
    { config: { rateLimit: { max: 120, timeWindow: '1 minute' } } },
    async (request, reply) => {
      let recording: { bytes: Buffer; filename: string; mimeType: string } | undefined;
      let message: string | undefined;
      for await (const part of request.parts({
        limits: {
          fileSize: audioFileLimit,
          files: 1,
          fields: 1,
          parts: 2,
          fieldSize: 8 * 1024 * 1024,
        },
      })) {
        if (part.type === 'file') {
          if (part.fieldname !== 'file' || !part.mimetype.startsWith('audio/'))
            return reply.code(400).send({ error: 'Choose an audio recording.' });
          const bytes = await part.toBuffer();
          if (part.file.truncated || !bytes.length || bytes.length > audioFileLimit)
            return reply.code(400).send({ error: 'Choose an audio recording smaller than 25 MB.' });
          recording = {
            bytes,
            filename: part.filename || 'voice.webm',
            mimeType: part.mimetype,
          };
        } else {
          if (part.fieldname !== 'message' || part.valueTruncated || typeof part.value !== 'string')
            return reply.code(400).send({ error: 'Check the voice message details.' });
          message = part.value;
        }
      }

      if (!recording) return reply.code(400).send({ error: 'Choose an audio recording.' });
      if (!message) return reply.code(400).send({ error: 'Check the voice message details.' });
      let decoded: unknown;
      try {
        decoded = JSON.parse(message);
      } catch {
        return reply.code(400).send({ error: 'Check the voice message details.' });
      }
      if (!audioMessageEnvelope.safeParse(decoded).success)
        return reply.code(400).send({ error: 'Check the voice message details.' });

      try {
        const result = await legacyApi.submitAudioMessage(
          recording.bytes,
          recording.filename,
          recording.mimeType,
          message,
        );
        return reply.code(result.statusCode).send(result.body);
      } catch (error) {
        if (!(error instanceof MessageProxyError)) throw error;
        request.log.error({ err: error }, 'Could not forward the voice message to Nod.');
        return reply.code(502).send({ error: error.message });
      }
    },
  );
  app.get<{ Params: { id: string } }>('/api/artifacts/:id', async (request, reply) => {
    const id = z.uuid().safeParse(request.params.id);
    if (!id.success) return reply.code(400).send({ error: 'Invalid artifact ID.' });

    const controller = new AbortController();
    const abortUpstream = () => controller.abort();
    reply.raw.once('close', abortUpstream);
    try {
      const response = await legacyApi.readArtifact(
        id.data,
        request.headers.range,
        controller.signal,
      );
      if (controller.signal.aborted || reply.raw.destroyed) return;

      const headers = new Headers();
      for (const name of [
        'accept-ranges',
        'cache-control',
        'content-disposition',
        'content-length',
        'content-range',
        'content-security-policy',
        'content-type',
        'x-content-type-options',
      ]) {
        const value = response.headers.get(name);
        if (value) headers.set(name, value);
      }

      reply.hijack();
      reply.raw.writeHead(response.status, Object.fromEntries(headers.entries()));
      if (response.body) await pipeline(nodeStream(response.body), reply.raw);
      else reply.raw.end();
    } catch (error) {
      if (controller.signal.aborted || reply.raw.destroyed) return;
      if (reply.sent) {
        request.log.error({ err: error }, 'Nod artifact stream ended unexpectedly.');
        reply.raw.destroy(error instanceof Error ? error : undefined);
        return;
      }
      if (!(error instanceof MessageProxyError)) throw error;
      request.log.error({ err: error }, 'Could not read a Nod artifact.');
      return reply.code(502).send({ error: error.message });
    } finally {
      reply.raw.off('close', abortUpstream);
    }
  });
  app.get('/api/messages', async (request, reply) => {
    const parsed = messageHistoryQuery.safeParse(request.query);
    if (!parsed.success) return reply.code(400).send({ error: 'Invalid message history query.' });
    return messageHistoryStore.list(parsed.data);
  });
  app.post(
    '/api/messages',
    { bodyLimit: 1_000_000, config: { rateLimit: { max: 120, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const parsed = messageSubmissionInput.safeParse(request.body);
      if (!parsed.success) return reply.code(400).send({ error: 'Invalid chat message.' });

      try {
        const result = await messageSubmitter(parsed.data);
        return reply.code(result.statusCode).send(result.body);
      } catch (error) {
        if (!(error instanceof MessageProxyError)) throw error;
        request.log.error({ err: error }, 'Could not forward text message to Nod.');
        return reply.code(502).send({ error: error.message });
      }
    },
  );
  app.patch<{ Body: AccountUpdate }>('/api/account', async (request, reply) => {
    const parsed = accountUpdate.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'Invalid account settings.' });
    reply.header('cache-control', 'no-store');
    return accountStore.update(parsed.data);
  });

  return app;
}
