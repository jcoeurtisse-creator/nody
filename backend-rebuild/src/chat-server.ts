import 'dotenv/config';
import { config as loadDotenv } from 'dotenv';
import { isAbsolute, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { callbackOrigin } from './callback-origin.js';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const configuredPort = process.env.BACKEND_PORT ?? process.env.PORT;
const configuredHost = process.env.BACKEND_HOST ?? process.env.NOD_HOST;
const configuredWebOrigins = process.env.NOD_WEB_ORIGIN;
loadDotenv({ path: resolve(projectRoot, '.env'), override: false });

const port = Number(configuredPort ?? 4311);
const host = configuredHost ?? '127.0.0.1';
if (!['localhost', '127.0.0.1', '::1'].includes(host))
  throw new Error('NOD_HOST must be localhost, 127.0.0.1 or ::1 for this backend version.');
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error('PORT must be an integer between 1 and 65535.');
if (configuredWebOrigins !== undefined)
  throw new Error('NOD_WEB_ORIGIN is not used by this local Vite-proxied backend.');

process.env.PORT = String(port);
process.env.NOD_HOST = host;
process.env.NOD_DATA_ROOT = process.env.NOD_DATA_ROOT
  ? isAbsolute(process.env.NOD_DATA_ROOT)
    ? process.env.NOD_DATA_ROOT
    : resolve(projectRoot, process.env.NOD_DATA_ROOT)
  : resolve(projectRoot, '.local');
delete process.env.NOD_WEB_ORIGIN;
const publicWebOrigin = callbackOrigin(process.env) ?? 'http://127.0.0.1:5173';
process.env.NOD_PUBLIC_URL = publicWebOrigin;
const publicUrl = new URL(publicWebOrigin);
if (
  !['localhost', '127.0.0.1', '[::1]'].includes(publicUrl.hostname) &&
  !process.env.NOD_AUTH_TOKEN
) {
  const { accessKey } = await import('../../src/server/access.ts');
  process.env.NOD_AUTH_TOKEN = await accessKey(process.env.NOD_DATA_ROOT);
}
const { createChatRuntime } = await import('./chat-runtime.js');
const app = await createChatRuntime(publicWebOrigin);
await app.listen({ port, host });

for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.once(signal, () => {
    void app.close().catch((error: unknown) => {
      console.error('The chat backend could not shut down cleanly.', error);
      process.exitCode = 1;
    });
  });
