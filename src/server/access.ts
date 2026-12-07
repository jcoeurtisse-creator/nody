import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { chmod, link, lstat, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { FastifyInstance, FastifyRequest } from 'fastify';

const token = /^[A-Za-z0-9_-]{43}$/;

async function localKey(dataRoot: string, name: 'access-key' | 'trace-key') {
  const path = join(dataRoot, name);
  if (!token.test(await readFile(path, 'utf8').catch(() => ''))) {
    await mkdir(dataRoot, { recursive: true, mode: 0o700 });
    const draft = `${path}.${randomUUID()}`;
    await writeFile(draft, randomBytes(32).toString('base64url'), { flag: 'wx', mode: 0o600 });
    await link(draft, path)
      .catch((error: NodeJS.ErrnoException) => {
        if (error.code !== 'EEXIST') throw error;
      })
      .finally(() => rm(draft, { force: true }));
  }
  const info = await lstat(path);
  const key = info.isFile() ? await readFile(path, 'utf8') : '';
  if (!token.test(key)) throw new Error(`Delete ${path} and restart Nod.`);
  if (info.mode & 0o077) await chmod(path, 0o600);
  return key;
}

export const accessKey = (dataRoot: string) => localKey(dataRoot, 'access-key');
export const traceKey = (dataRoot: string) => localKey(dataRoot, 'trace-key');

export const accessCookie = (port: number) => `nod-access-${port}`;

export function registerLocalAccess(
  app: FastifyInstance,
  port: number,
  access: {
    key: string;
    desktop?: boolean;
    origin?: string;
    bearer?: boolean;
    webOrigins?: readonly string[];
  },
) {
  const desktop = access.desktop === true;
  const origin = access.origin ? new URL(access.origin) : undefined;
  const webOrigins = new Set(access.webOrigins ?? []);
  const hosts = new Set(
    desktop
      ? [`127.0.0.1:${port}`]
      : origin
        ? [origin.host]
        : ['localhost', '127.0.0.1', '[::1]'].map((name) => new URL(`http://${name}:${port}`).host),
  );
  const expected = Buffer.from(access.key);
  const cookie = accessCookie(port);
  const matches = (value: unknown) => {
    const actual = typeof value === 'string' ? Buffer.from(value) : undefined;
    return !!actual && actual.length === expected.length && timingSafeEqual(actual, expected);
  };
  const presented = (request: FastifyRequest) =>
    desktop
      ? request.headers['x-nod-desktop-token']
      : access.bearer && request.headers.authorization !== undefined
        ? /^Bearer ([^\s]+)$/i.exec(request.headers.authorization)?.[1]
        : request.headers.cookie
            ?.split(';')
            .map((part) => part.trim())
            .find((part) => part.startsWith(`${cookie}=`))
            ?.slice(cookie.length + 1);
  const pages = new Set([
    '/',
    '/tasks',
    '/memory',
    '/usage',
    '/vault',
    '/trust',
    '/apps',
    '/onboarding',
    '/connected.html',
    '/channels',
    '/settings',
    '/settings/models',
    '/settings/apps',
    '/settings/memory',
    '/browser',
    '/privacy',
    '/privacy/',
  ]);
  app.addHook('onRequest', async (request, reply) => {
    reply
      .header('X-Content-Type-Options', 'nosniff')
      .header('Referrer-Policy', 'no-referrer')
      .header('Cache-Control', 'no-store')
      .header('Content-Security-Policy', "frame-ancestors 'none'");
    const path = request.url.split('?')[0];
    if (!hosts.has(request.headers.host || ''))
      return reply.code(403).send({ error: 'This host is not permitted.' });
    if (
      !desktop &&
      request.method === 'POST' &&
      ['/api/webhooks/composio', '/api/webhooks/telegram', '/api/webhooks/whatsapp'].includes(path)
    )
      return;
    if (!desktop && request.method === 'GET' && path === '/api/webhooks/whatsapp') return;
    if (request.headers.origin) {
      let requested: URL;
      try {
        requested = new URL(request.headers.origin);
      } catch {
        return reply.code(403).send({ error: 'Invalid origin.' });
      }
      if (
        (!webOrigins.has(request.headers.origin) &&
          (origin
            ? request.headers.origin !== origin.origin
            : requested.protocol !== 'http:' ||
              request.headers.origin !== requested.origin ||
              !hosts.has(requested.host))) ||
        (desktop && request.headers.origin !== `http://127.0.0.1:${port}`)
      )
        return reply.code(403).send({ error: 'This origin is not permitted.' });
    }
    const webOrigin = request.headers.origin && webOrigins.has(request.headers.origin);
    if (webOrigin) {
      reply
        .header('Access-Control-Allow-Origin', request.headers.origin!)
        .header('Access-Control-Allow-Credentials', 'true');
      const vary = String(reply.getHeader('Vary') ?? '');
      if (!vary.split(',').some((value) => value.trim().toLowerCase() === 'origin'))
        reply.header('Vary', vary ? `${vary}, Origin` : 'Origin');
    }
    const preflight =
      request.method === 'OPTIONS' &&
      !!request.headers['access-control-request-method'] &&
      (path === '/api' || path.startsWith('/api/'));
    if (preflight) {
      const method = request.headers['access-control-request-method']!.toUpperCase();
      const methods = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'];
      const allowedHeaders = ['content-type', 'authorization', 'x-nod-account'];
      const requestedHeaders =
        request.headers['access-control-request-headers']
          ?.split(',')
          .map((header) => header.trim().toLowerCase())
          .filter(Boolean) ?? [];
      if (
        !webOrigin ||
        !methods.includes(method) ||
        requestedHeaders.some((header) => !allowedHeaders.includes(header))
      )
        return reply.code(403).send({ error: 'This preflight request is not permitted.' });
      return reply
        .header('Access-Control-Allow-Methods', methods.join(', '))
        .header('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-nod-Account')
        .header('Access-Control-Max-Age', '600')
        .code(204)
        .send();
    }
    const pageNavigation =
      request.method === 'GET' &&
      (pages.has(path) || /^\/payments\/[A-Za-z0-9_-]+\/?$/.test(path)) &&
      request.headers['sec-fetch-mode'] === 'navigate' &&
      request.headers['sec-fetch-dest'] === 'document';
    const state = new URLSearchParams(request.url.split('?')[1]).getAll('state');
    const appCallback =
      request.method === 'GET' &&
      ['/api/apps/callback', '/api/models/oauth/callback'].includes(path) &&
      state.length === 1 &&
      token.test(state[0]);
    const connectionBridge =
      !desktop &&
      ['GET', 'POST'].includes(request.method) &&
      /^\/api\/apps\/connect\/[A-Za-z0-9_-]{43}$/.test(request.url);
    const open =
      appCallback ||
      connectionBridge ||
      (!desktop &&
        ((request.method === 'POST' && path === '/api/access') ||
          (request.method === 'GET' && path === '/api/privacy')));
    if (
      !open &&
      (path === '/api' ||
        path.startsWith('/api/') ||
        request.routeOptions.url?.startsWith('/api/')) &&
      !matches(presented(request))
    )
      return reply.code(401).send({
        error: desktop
          ? 'Open Nod in the desktop app.'
          : access.bearer
            ? 'Enter your server authentication token.'
            : 'Open Nod from the link in your terminal.',
      });
    if (
      request.headers['sec-fetch-site'] === 'cross-site' &&
      !webOrigin &&
      !appCallback &&
      !pageNavigation &&
      !(
        connectionBridge &&
        request.method === 'GET' &&
        request.headers['sec-fetch-mode'] === 'navigate' &&
        request.headers['sec-fetch-dest'] === 'document'
      )
    )
      return reply.code(403).send({ error: 'Cross-site requests are not permitted.' });
  });
  if (!desktop)
    app.post('/api/access', { bodyLimit: 4096 }, async (request, reply) => {
      if (!matches((request.body as { key?: unknown } | undefined)?.key))
        return reply.code(401).send({ error: 'This link is no longer valid.' });
      return reply
        .header(
          'Set-Cookie',
          `${cookie}=${access.key}; Path=/; HttpOnly; SameSite=${webOrigins.size ? 'None; Secure; Partitioned' : 'Strict'}; Max-Age=34560000${!webOrigins.size && origin?.protocol === 'https:' ? '; Secure' : ''}`,
        )
        .code(204)
        .send();
    });
}
