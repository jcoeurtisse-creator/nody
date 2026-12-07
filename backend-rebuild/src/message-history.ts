import { z } from 'zod';
import type { Pool } from 'pg';
import type { Message, MessageHistoryPage } from '../../src/shared/contracts.ts';

export const messageHistoryQuery = z.object({
  before: z.iso.datetime({ offset: true }).optional(),
  beforeId: z.uuid().optional(),
  threadId: z.uuid().optional(),
});

export type MessageHistoryQuery = z.infer<typeof messageHistoryQuery>;

export interface MessageHistoryStore {
  list(query: MessageHistoryQuery): Promise<MessageHistoryPage>;
}

const artifactSchema = z.object({
  id: z.string(),
  name: z.string(),
  mimeType: z.string(),
  size: z.number(),
  url: z.string(),
  source: z
    .enum(['browser_screenshot', 'sticker', 'sticker-preview', 'location', 'contact'])
    .optional(),
});

const messageRowSchema = z.object({
  id: z.uuid(),
  role: z.enum(['user', 'assistant']),
  text: z.string(),
  displayText: z.string().nullable(),
  audioCaption: z.string().nullable(),
  turnId: z.uuid().nullable(),
  createdAt: z.union([z.date(), z.iso.datetime({ offset: true })]),
  attachments: z.array(artifactSchema),
  streamId: z.string().nullable(),
  reaction: z.string().nullable(),
  replyToMessageId: z.uuid().nullable(),
});

export function createMessageHistoryStore(
  database: Pick<Pool, 'query'>,
  ownerId: string,
): MessageHistoryStore {
  return {
    async list(query) {
      const thread = (
        await database.query<{ id: string; chatClearedAt: Date | null }>(
          `SELECT id,chat_cleared_at AS "chatClearedAt" FROM threads
           WHERE owner_id=$1 AND archived_at IS NULL`,
          [ownerId],
        )
      ).rows[0];
      if (!thread) return { messages: [], hasMore: false };
      if (query.threadId !== undefined && query.threadId !== thread.id)
        throw Object.assign(new Error('This conversation has been reset. Reload it.'), {
          statusCode: 409,
        });

      const result = await database.query(
        `SELECT m.id,m.role,m.text,
           CASE WHEN m.role='user' THEN m.display_text END AS "displayText",
           m.audio_caption AS "audioCaption",m.turn_id AS "turnId",
           m.created_at AS "createdAt",m.attachments,m.stream_id AS "streamId",
           m.reaction,m.reply_to_message_id AS "replyToMessageId"
         FROM messages m
         WHERE m.owner_id=$1 AND m.thread_id=$4 AND m.hidden_at IS NULL
           AND m.created_at>=COALESCE($5::timestamptz,'-infinity')
           AND ($2::timestamptz IS NULL
             OR ($3::uuid IS NULL AND date_trunc('milliseconds',m.created_at AT TIME ZONE 'UTC')
               < date_trunc('milliseconds',$2::timestamptz AT TIME ZONE 'UTC'))
             OR ($3::uuid IS NOT NULL AND
               (date_trunc('milliseconds',m.created_at AT TIME ZONE 'UTC'),m.id)
               < (date_trunc('milliseconds',$2::timestamptz AT TIME ZONE 'UTC'),$3::uuid)))
         ORDER BY date_trunc('milliseconds',m.created_at AT TIME ZONE 'UTC') DESC,m.id DESC
         LIMIT 61`,
        [ownerId, query.before ?? null, query.beforeId ?? null, thread.id, thread.chatClearedAt],
      );
      const page = result.rows.slice(0, 60).reverse();
      const messages: Message[] = page.map((row) => {
        const parsed = messageRowSchema.parse(row);
        const createdAt =
          parsed.createdAt instanceof Date
            ? parsed.createdAt.toISOString()
            : new Date(parsed.createdAt).toISOString();
        return {
          id: parsed.id,
          role: parsed.role,
          text: parsed.text,
          ...(parsed.displayText !== null ? { displayText: parsed.displayText } : {}),
          ...(parsed.audioCaption !== null ? { audioCaption: parsed.audioCaption } : {}),
          turnId: parsed.turnId,
          createdAt,
          attachments: parsed.attachments,
          streamId: parsed.streamId,
          reaction: parsed.reaction,
          replyToMessageId: parsed.replyToMessageId,
          reactions: parsed.reaction ? [{ actor: 'user' as const, reaction: parsed.reaction }] : [],
        };
      });
      return { messages, hasMore: result.rows.length > 60 };
    },
  };
}
