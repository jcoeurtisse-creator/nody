import { z } from 'zod';
import { questionAnswerSchema } from '../../src/shared/answer-choices.ts';
import { messageTextLimit } from '../../src/shared/message-limits.ts';

export const messageSubmissionInput = z
  .object({
    text: z
      .string()
      .max(messageTextLimit)
      .transform((value) => (value.trim() ? value : '')),
    displayText: z.string().max(1_000_000).optional(),
    attachmentIds: z.array(z.uuid()).max(100).optional(),
    replyToMessageId: z.uuid().optional(),
    questionAnswer: questionAnswerSchema.optional(),
    cardChoice: z.literal(true).optional(),
    approvalAnswer: z.object({ approvalId: z.uuid(), approved: z.boolean() }).strict().optional(),
    replyQuote: z.string().trim().min(1).max(4000).optional(),
    clientMessageId: z.uuid().optional(),
    threadId: z.uuid().optional(),
    chatClearedAt: z.iso.datetime().nullable().optional(),
    seenMessageId: z.uuid().optional(),
    verificationRequestId: z.uuid().optional(),
  })
  .strict()
  .refine((value) => value.text.length > 0 || (value.attachmentIds?.length ?? 0) > 0)
  .refine(
    (value) =>
      !value.questionAnswer || (Boolean(value.replyToMessageId) && !value.verificationRequestId),
  )
  .refine(
    (value) =>
      !value.approvalAnswer ||
      (Boolean(value.replyToMessageId) &&
        !value.questionAnswer &&
        !value.verificationRequestId &&
        (value.attachmentIds?.length ?? 0) === 0),
  )
  .refine(
    (value) =>
      !value.cardChoice ||
      (Boolean(value.replyToMessageId) &&
        !value.questionAnswer &&
        !value.approvalAnswer &&
        !value.verificationRequestId &&
        (value.attachmentIds?.length ?? 0) === 0),
  );

export type MessageSubmissionInput = z.infer<typeof messageSubmissionInput>;

export interface LegacyApiResponse {
  statusCode: number;
  body: unknown;
}

export interface ConversationResetInput {
  threadId: string;
  forget?: boolean;
}

export interface RestartContextInput {
  threadId: string;
  turnId: string;
}

export class MessageProxyError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'MessageProxyError';
  }
}

export function createNodApiClient(options: {
  authToken: string;
  backendUrl: string;
  port: number;
  fetchImpl?: typeof fetch;
}) {
  const backend = new URL(options.backendUrl);
  const loopbackHosts = new Set(['localhost', '127.0.0.1', '[::1]']);
  if (
    !['http:', 'https:'].includes(backend.protocol) ||
    !loopbackHosts.has(backend.hostname) ||
    backend.username ||
    backend.password ||
    backend.pathname !== '/' ||
    backend.search ||
    backend.hash
  )
    throw new Error('NOD_LEGACY_BACKEND_URL must be a loopback HTTP(S) origin.');
  if (Number(backend.port || (backend.protocol === 'https:' ? 443 : 80)) === options.port)
    throw new Error('NOD_LEGACY_BACKEND_URL must not point to this backend.');

  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const openEvents = async (signal: AbortSignal): Promise<ReadableStream<Uint8Array>> => {
    let response: Response;
    try {
      response = await fetchImpl(new URL('/api/events', backend), {
        headers: {
          authorization: `Bearer ${options.authToken}`,
          accept: 'text/event-stream',
        },
        signal,
        cache: 'no-store',
        redirect: 'error',
      });
    } catch (error) {
      if (signal.aborted) throw error;
      throw new MessageProxyError('The existing Nod event stream could not be reached.', {
        cause: error,
      });
    }

    if (!response.ok)
      throw new MessageProxyError(
        `The existing Nod event stream returned HTTP ${response.status}.`,
      );
    if (!/^text\/event-stream(?:\s*;|$)/i.test(response.headers.get('content-type') ?? ''))
      throw new MessageProxyError('The existing Nod server returned an invalid event stream.');
    if (!response.body)
      throw new MessageProxyError('The existing Nod server returned an empty event stream.');
    return response.body;
  };

  const readArtifact = async (
    id: string,
    range?: string,
    signal?: AbortSignal,
  ): Promise<Response> => {
    try {
      return await fetchImpl(new URL(`/api/artifacts/${encodeURIComponent(id)}`, backend), {
        headers: {
          authorization: `Bearer ${options.authToken}`,
          ...(range ? { range } : {}),
        },
        signal,
        cache: 'no-store',
        redirect: 'error',
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new MessageProxyError('The existing Nod artifact could not be reached.', {
        cause: error,
      });
    }
  };

  const request = async (path: string, init?: RequestInit): Promise<LegacyApiResponse> => {
    let response: Response;
    try {
      response = await fetchImpl(new URL(path, backend), {
        ...init,
        headers: {
          authorization: `Bearer ${options.authToken}`,
          ...init?.headers,
        },
        redirect: 'error',
      });
    } catch (error) {
      throw new MessageProxyError('The existing Nod server could not be reached.', {
        cause: error,
      });
    }

    try {
      return { statusCode: response.status, body: (await response.json()) as unknown };
    } catch (error) {
      throw new MessageProxyError('The existing Nod server returned an invalid response.', {
        cause: error,
      });
    }
  };

  return {
    readAppState: () => request('/api/state'),
    searchMessages: (query: string) =>
      request(`/api/messages/search?q=${encodeURIComponent(query)}`),
    readMessagesAround: (id: string) => request(`/api/messages/around/${encodeURIComponent(id)}`),
    openEvents,
    readArtifact,
    resetConversation: (input: ConversationResetInput) =>
      request('/api/conversation/reset', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      }),
    restartContext: (input: RestartContextInput) =>
      request('/api/conversation/restart-context', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      }),
    stopThread: () => request('/api/thread/stop', { method: 'POST' }),
    renewUploads: (ids: string[]) =>
      request('/api/uploads/renew', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ids }),
      }),
    uploadFile: (bytes: Uint8Array, filename: string, mimeType: string) => {
      const form = new FormData();
      form.append('file', new Blob([Uint8Array.from(bytes)], { type: mimeType }), filename);
      return request('/api/uploads', { method: 'POST', body: form });
    },
    submitAudioMessage: (
      bytes: Uint8Array,
      filename: string,
      mimeType: string,
      message: string,
    ) => {
      const form = new FormData();
      form.append('message', message);
      form.append('file', new Blob([Uint8Array.from(bytes)], { type: mimeType }), filename);
      return request('/api/messages/audio', { method: 'POST', body: form });
    },
    submitMessage: (input: MessageSubmissionInput) =>
      request('/api/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      }),
  };
}
