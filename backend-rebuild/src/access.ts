import { timingSafeEqual } from 'node:crypto';
import type { FastifyInstance, FastifyRequest } from 'fastify';

export function accessCookie(port: number) {
  return `nod-access-${port}`;
}

export function registerAccess(
  app: FastifyInstance,
  options: {
    key: string;
    port: number;
    secureCookies: boolean;
    webOrigins?: readonly string[];
  },
) {
  const expected = Buffer.from(options.key);
  const cookie = accessCookie(options.port);
  const webOrigins = new Set(options.webOrigins ?? []);
  const hosts = new Set(
    ['localhost', '127.0.0.1', '[::1]'].map((name) => `${name}:${options.port}`),
  );
  const matches = (value: unknown) => {
    const actual = typeof value === 'string' ? Buffer.from(value) : undefined;
    return !!actual && actual.length === expected.length && timingSafeEqual(actual, expected);
  };
  const cookieValue = (request: FastifyRequest) => {
    const values = (request.headers.cookie ?? '')
      .split(';')
      .map((part) => part.trim())
      .filter((part) => part.startsWith(`${cookie}=`))
      .map((part) => part.slice(cookie.length + 1));
    return values.length === 1 ? values[0] : undefined;
  };

  app.addHook('onRequest', async (request, reply) => {
    reply
      .header('X-Content-Type-Options', 'nosniff')
      .header('Referrer-Policy', 'no-referrer')
      .header('Cache-Control', 'no-store')
      .header('Content-Security-Policy', "frame-ancestors 'none'");

    if (!hosts.has(request.headers.host?.toLowerCase() ?? ''))
      return reply.code(403).send({ error: 'This host is not permitted.' });

    const path = request.url.split('?')[0];
    const origin = request.headers.origin;
    if (origin) {
      const webOrigin = webOrigins.has(origin);
      const sameOrigin = origin === `${request.protocol}://${request.headers.host?.toLowerCase()}`;
      if (!webOrigin && !sameOrigin)
        return reply.code(403).send({ error: 'This origin is not permitted.' });

      if (webOrigin) {
        const corsHeaders = {
          'Access-Control-Allow-Origin': origin,
          'Access-Control-Allow-Credentials': 'true',
          'Access-Control-Expose-Headers':
            'Accept-Ranges, Content-Disposition, Content-Length, Content-Range',
        };
        for (const [name, value] of Object.entries(corsHeaders)) {
          reply.header(name, value);
          reply.raw.setHeader(name, value);
        }
        const vary = String(reply.getHeader('Vary') ?? '');
        if (!vary.split(',').some((value) => value.trim().toLowerCase() === 'origin')) {
          const value = vary ? `${vary}, Origin` : 'Origin';
          reply.header('Vary', value);
          reply.raw.setHeader('Vary', value);
        }
      }
    }

    const preflight =
      request.method === 'OPTIONS' &&
      !!request.headers['access-control-request-method'] &&
      (path === '/api' || path.startsWith('/api/'));
    if (preflight) {
      const method = request.headers['access-control-request-method']!.toUpperCase();
      const methods = ['GET', 'HEAD', 'POST', 'PATCH', 'OPTIONS'];
      const allowedHeaders = ['content-type', 'x-nod-account'];
      const requestedHeaders =
        request.headers['access-control-request-headers']
          ?.split(',')
          .map((header) => header.trim().toLowerCase())
          .filter(Boolean) ?? [];
      if (
        !origin ||
        !webOrigins.has(origin) ||
        !methods.includes(method) ||
        requestedHeaders.some((header) => !allowedHeaders.includes(header))
      )
        return reply.code(403).send({ error: 'This preflight request is not permitted.' });
      return reply
        .header('Access-Control-Allow-Methods', methods.join(', '))
        .header('Access-Control-Allow-Headers', 'Content-Type, X-nod-Account')
        .header('Access-Control-Max-Age', '600')
        .code(204)
        .send();
    }

    if (path === '/api/health' || (request.method === 'POST' && path === '/api/access')) return;
    if ((path === '/api' || path.startsWith('/api/')) && !matches(cookieValue(request)))
      return reply.code(401).send({ error: 'Open the backend with your access token.' });
  });

  app.post(
    '/api/access',
    {
      bodyLimit: 4096,
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      const key =
        typeof request.body === 'object' && request.body !== null && 'key' in request.body
          ? request.body.key
          : undefined;
      if (!matches(key)) return reply.code(401).send({ error: 'This access token is not valid.' });

      const secure = options.secureCookies ? '; Secure' : '';
      return reply
        .header(
          'Set-Cookie',
          `${cookie}=${options.key}; Path=/; HttpOnly; SameSite=Strict; Max-Age=34560000${secure}`,
        )
        .code(204)
        .send();
    },
  );
}
