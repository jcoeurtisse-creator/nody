import { createAccountStore as createNodAccountStore } from '../../src/server/account-store.ts';
import type { AccountSettings, AccountUpdate, SessionResponse } from '../../src/shared/account.ts';
import type { Pool } from 'pg';

export interface AccountStore {
  initialize(): Promise<void>;
  read(): Promise<SessionResponse>;
  update(input: AccountUpdate): Promise<SessionResponse>;
  close?(): Promise<void>;
}

const ownerId = 'local-development';
const user = { id: ownerId, name: 'You', email: null, avatarUrl: null } as const;

function session(settings: AccountSettings): SessionResponse {
  return {
    user,
    settings,
    capabilities: { developer: false, turnTraces: false, traces: false, updatesEmail: false },
  };
}

export function createAccountStore(pool: Pool): AccountStore {
  const store = createNodAccountStore(pool);
  return {
    initialize: () => store.initialize(),
    async read() {
      const [settings, consent] = await Promise.all([
        store.read(ownerId),
        store.readConsent(ownerId),
      ]);
      return session({ ...settings, usageData: consent.enabled });
    },
    async update(input) {
      await store.update(ownerId, input);
      const [settings, consent] = await Promise.all([
        store.read(ownerId),
        store.readConsent(ownerId),
      ]);
      return session({ ...settings, usageData: consent.enabled });
    },
    async close() {
      await pool.end();
    },
  };
}
