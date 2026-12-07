# Nod chat backend

This backend serves the Nod web chat using Nod's existing application runtime,
database, account store, and message pipeline. It does not forward chat requests
to a separately running Nod server. It exposes chat, memory management, and the
related account, configuration, preference, speech-input, app-catalog,
app-connection, usage/trust, upload, and artifact routes needed by Nod Web.
Other Nod API routes return `404`; Telegram is disabled, while WhatsApp setup
and delivery are enabled. Schedule creation, updates, history, and execution
are enabled. Tasks support listing, details and activity, workspace-command
history, title and model updates, stopping work, and schedule drafts from
completed tasks. Local file settings expose the current protected-folder list
and let the owner restore access to a folder; the existing preferences route
controls whether local file access is enabled. Onboarding profile answers and
updates-email signup use Nod's existing privacy-aware handling; signup requires
explicit consent and enabled usage-data sharing. Usage supports reading the
activity and trust ledger, exporting
activity, and updating spending limits. The vault supports listing, viewing,
revealing, importing, creating, editing, and deleting the owner's entries.
Model connections can be added, changed, refreshed, and removed; model
selection, backups, routes, and sign-in use Nod's existing model service.
The memory page supports reviewing, creating, editing, importing, exporting,
archiving, restoring, and forgetting notes and learned skills using Nod's
existing memory service and storage.
Hourly background memory reflection runs when memory is enabled and a memory
model is configured. Eligible completed tasks may also be reviewed for reusable
procedures and saved as learned skills when a memory model is configured.
Neither feature reprocesses existing entries or tasks.

## Run

Copy `.env.example` to `.env` for backend-specific settings, then install
dependencies and start the backend. Settings from Nod's root `.env`, including
`DATABASE_URL`, are used when they are not set in the backend `.env`.

```sh
npm install
npm start
```

For development, use `npm run dev`. The service listens on `127.0.0.1:4311` by
default; `NOD_HOST` and `PORT` can override this, but this backend version only
permits loopback hosts. By default, it uses Nod's existing `.local` data
directory and the configured database. If Nod uses a custom data directory, set
`NOD_DATA_ROOT` to its absolute path in this backend's `.env`. Settings from
Nod's root `.env` are loaded when absent from the backend environment file.
Relative `NOD_DATA_ROOT` values are resolved from Nod's project root.
`PORT` or `NOD_HOST` in Nod's `.env` do not override the backend's loopback
address on port 4311; use `BACKEND_PORT` or `BACKEND_HOST` for backend-specific
overrides. App OAuth callbacks use the exact frontend origin configured by
`NOD_CALLBACK_ORIGIN`, derived from Codespaces port-forwarding environment
values, or defaulted to `http://127.0.0.1:5173`. The backend sets its internal
`NOD_PUBLIC_URL` for this origin and uses Nod's local access key as the access
token when a forwarded HTTPS origin needs one. If you set a custom
`NOD_CALLBACK_ORIGIN` outside Codespaces, make it available to both the backend
and Vite process.

Run `nod-web` with `NOD_BACKEND_URL=http://127.0.0.1:4311`. Its Vite development
proxy forwards API requests to this backend and sets the internal `Origin`
and `Host` headers to that exact frontend origin, as required by Nod's origin
checks. The browser-facing origin remains protected by Nod's access cookie. Do
not set `NOD_WEB_ORIGIN` for this proxied setup.

For a VS Code or Codespaces forwarded port, the browser still uses the
forwarded HTTPS origin while Vite proxies requests to the local backend. OAuth
providers must allow the exact callback URI
`<NOD_CALLBACK_ORIGIN>/api/apps/callback`. Do not expose port 4311 directly or
use wildcard origins.

`GET /api/health` reports backend health and requires the same access cookie as
other API routes. The access-token exchange and privacy notice are public.

## Check

```sh
npm test
npm run typecheck
```
