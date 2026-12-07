const routes = new Set([
  'GET /api/session',
  'PATCH /api/account',
  'POST /api/account/welcome',
  'POST /api/account/model-setup',
  'GET /api/configuration',
  'GET /api/state',
  'GET /api/events',
  'GET /api/preferences',
  'PATCH /api/preferences',
  'GET /api/speech',
  'POST /api/speech/prepare',
  'POST /api/speech/voices/refresh',
  'POST /api/speech/preview',
  'GET /api/models',
  'GET /api/models/azure',
  'POST /api/models/keys',
  'POST /api/models/endpoints',
  'PUT /api/models/selection',
  'PUT /api/models/backups',
  'PUT /api/models/routes',
  'POST /api/models/oauth',
  'POST /api/models/oauth/complete',
  'GET /api/models/oauth/callback',
  'GET /api/vault',
  'POST /api/vault',
  'POST /api/vault/import',
  'GET /api/vault/activity',
  'PATCH /api/vault/:id',
  'POST /api/vault/:id/details',
  'POST /api/vault/:id/password',
  'POST /api/vault/:id/card-number',
  'DELETE /api/vault/:id',
  'GET /api/vault/:id/icon',
  'GET /api/tasks',
  'GET /api/local-files/keep-out',
  'DELETE /api/local-files/keep-out',
  'GET /api/channels',
  'GET /api/channel-settings',
  'GET /api/channel-settings/whatsapp/pairing',
  'POST /api/channel-settings/whatsapp/pairing',
  'DELETE /api/channel-settings/whatsapp/pairing',
  'POST /api/channel-settings/whatsapp/phone',
  'POST /api/channel-settings/whatsapp/reconnect',
  'PUT /api/channel-settings/whatsapp',
  'DELETE /api/channel-settings/whatsapp',
  'GET /api/webhooks/whatsapp',
  'POST /api/webhooks/whatsapp',
  'GET /api/schedules',
  'GET /api/schedules/ideas',
  'GET /api/schedule-runs',
  'GET /api/apps',
  'GET /api/apps/catalog',
  'GET /api/apps/callback',
  'GET /api/trust',
  'GET /api/trust/entries',
  'GET /api/trust/export',
  'PUT /api/trust/limit',
  'GET /api/memory',
  'GET /api/memory/export',
  'PATCH /api/memory',
  'POST /api/memory/notes',
  'POST /api/memory/import',
  'POST /api/memory/archive/restore',
  'POST /api/memory/archive/forget',
  'GET /api/messages',
  'GET /api/messages/search',
  'GET /api/privacy',
  'GET /api/health',
  'POST /api/access',
  'POST /api/messages',
  'POST /api/messages/audio',
  'POST /api/apps/setup-status',
  'POST /api/apps/setup-return',
  'POST /api/apps/setup-cancel',
  'POST /api/onboarding/profile',
  'POST /api/onboarding/updates-email',
  'POST /api/apps/mcp',
  'POST /api/thread/stop',
  'POST /api/conversation/reset',
  'POST /api/conversation/restart-context',
  'POST /api/uploads',
  'POST /api/uploads/renew',
]);

export function isEnabledRoute(method: string, path: string) {
  return (
    routes.has(`${method} ${path}`) ||
    (method === 'GET' &&
      (/^\/api\/messages\/around\/[^/]+$/.test(path) ||
        /^\/api\/tasks\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?:\/(?:commands|schedule-draft))?$/.test(
          path,
        ) ||
        /^\/api\/models\/oauth\/status\/[A-Za-z0-9_-]{32,128}$/.test(path) ||
        /^\/api\/vault\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/icon$/.test(
          path,
        ) ||
        /^\/api\/artifacts\/[^/]+(?:\/metadata)?$/.test(path) ||
        /^\/api\/apps\/(?:catalog\/[^/]+|[^/]+)\/icon$/.test(path) ||
        /^\/api\/apps\/discovery\/[^/]+$/.test(path) ||
        /^\/api\/apps\/connect\/[A-Za-z0-9_-]{43}$/.test(path) ||
        /^\/api\/trust\/entries\/[0-9a-f-]{36}\/steps$/.test(path) ||
        /^\/api\/trust\/commands\/[0-9a-f-]{36}$/.test(path) ||
        /^\/api\/memory\/skills\/[^/]+\/history$/.test(path))) ||
    (method === 'PATCH' &&
      (/^\/api\/schedules\/[0-9a-f-]{36}$/.test(path) ||
        /^\/api\/memory\/notes\/[^/]+\/[^/]+$/.test(path) ||
        /^\/api\/memory\/skills\/[^/]+$/.test(path) ||
        /^\/api\/vault\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(path) ||
        /^\/api\/tasks\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(path) ||
        /^\/api\/apps\/mcp\/[^/]+$/.test(path))) ||
    (method === 'DELETE' &&
      (/^\/api\/schedules\/[0-9a-f-]{36}$/.test(path) ||
        /^\/api\/memory\/notes\/[^/]+\/[^/]+$/.test(path) ||
        /^\/api\/memory\/skills\/[^/]+$/.test(path) ||
        /^\/api\/vault\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(path) ||
        /^\/api\/tasks\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(path) ||
        /^\/api\/models\/oauth\/[A-Za-z0-9_-]{32,128}$/.test(path) ||
        /^\/api\/models\/connections\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
          path,
        ))) ||
    (method === 'POST' &&
      (/^\/api\/schedules\/[0-9a-f-]{36}\/(run|preview)$/.test(path) ||
        /^\/api\/schedules\/[0-9a-f-]{36}\/runs\/[0-9a-f-]{36}\/stop$/.test(path) ||
        /^\/api\/models\/connections\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/refresh$/.test(
          path,
        ) ||
        /^\/api\/vault\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/(details|password|card-number)$/.test(
          path,
        ) ||
        /^\/api\/tasks\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/stop$/.test(
          path,
        ) ||
        /^\/api\/messages\/[^/]+\/(reaction|dismiss)$/.test(path) ||
        /^\/api\/interactions\/[^/]+\/(select|dismiss)$/.test(path) ||
        /^\/api\/memory\/notes\/[^/]+\/[^/]+\/archive$/.test(path) ||
        /^\/api\/memory\/skills\/[^/]+\/restore$/.test(path) ||
        /^\/api\/apps\/[^/]+\/connect$/.test(path) ||
        /^\/api\/apps\/[^/]+\/accounts\/[^/]+\/disconnect$/.test(path) ||
        /^\/api\/apps\/discovery\/[^/]+\/(instance|authorize|complete)$/.test(path) ||
        /^\/api\/apps\/connect\/[A-Za-z0-9_-]{43}$/.test(path))) ||
    (method === 'PUT' &&
      (/^\/api\/schedules\/[0-9a-f-]{36}\/model$/.test(path) ||
        /^\/api\/tasks\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/model$/.test(
          path,
        ))) ||
    (method === 'POST' && path === '/api/schedules')
  );
}
