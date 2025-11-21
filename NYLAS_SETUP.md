# Nylas v3 Email Integration Setup

This guide explains how to configure, run, and test Nylas Hosted Authentication and Email APIs (read, send, reply) in this project.

## Prerequisites

- Node.js 18+
- Docker + Docker Compose
- Nylas account with a v3 application
- Microsoft (Outlook) app connected to Nylas (Hosted Authentication)

## Environment Variables

Create a `.env` in the repo root with at least:

```
# Core
NODE_ENV=development
PORT=3000
TW_FRONTEND_URL=http://localhost
TW_REDIRECT_URL=http://localhost/api/v1/user-integrations/redirect
TW_SECRET_KEY=changeme

# DB / Redis
TW_DB_NAME=dravox
TW_DB_HOST=db
TW_DB_PORT=5432
TW_DB_USERNAME=postgres
TW_DB_PASSWORD=postgres
TW_DB_ENABLE_SSL=false
# Option 1: Use Redis URL (recommended for cloud Redis services like Upstash)
# TW_REDIS_URL=rediss://default:password@host:port
# Option 2: Use host and port (for local Redis)
TW_REDIS_HOST=redis
TW_REDIS_PORT=6379

# Integrations
TW_ENABLED_INTEGRATIONS=slack,nylas

# Slack (optional)
TW_SLACK_CLIENT_ID=
TW_SLACK_CLIENT_SECRET=

# Nylas (v3)
NYLAS_CLIENT_ID=3e65a10c-7dac-471c-9113-5b94678e1710
NYLAS_API_KEY=nyk_v0_...    # your Nylas API key
NYLAS_API_URI=https://api.us.nylas.com/v3   # or https://api.eu.nylas.com/v3
NYLAS_REDIRECT_URI=http://localhost:3000/api/v1/user-integrations/redirect
```

Notes:

- Ensure `TW_ENABLED_INTEGRATIONS` includes `nylas`.
- `NYLAS_REDIRECT_URI` must exactly match the Callback URI configured in Nylas Dashboard → Application → Hosted Authentication.
- If you run behind a public dev URL, set `NYLAS_REDIRECT_URI` accordingly, e.g. `https://YOUR-DEV-HOST/api/v1/user-integrations/redirect`.

Which URL to use (/api vs none):

- If Nylas should hit your frontend/nginx host (recommended), include `/api`:
  - Example local: `http://localhost/api/v1/user-integrations/redirect`
  - Example public: `https://YOUR-DEV-HOST/api/v1/user-integrations/redirect`
- If Nylas should call the backend directly on port 3000, do NOT include `/api`:
  - Example: `http://localhost:3000/v1/user-integrations/redirect`

Make sure the value you set in `.env` for `NYLAS_REDIRECT_URI` matches exactly what you configure in the Nylas Dashboard.

## Run Services (DB, Redis) and App

Option A: Docker (recommended)

```
docker compose -f docker-compose-dev.yml up -d --build
```

- Backend will be on `http://localhost:3000`
- Frontend is served via nginx on `http://localhost` and proxies `/api` to backend
- Postgres: `localhost:5432`

Option B: Local (Nx) dev

```
npm install
npm run dev
```

This runs backend and frontend in watch mode.

## Hosted Authentication Flow (Outlook via Nylas)

1. Open app → Settings → Integrations.
2. Click "Outlook (via Nylas)" Connect.
3. Complete Microsoft authentication; you will be redirected back to `NYLAS_REDIRECT_URI`.
4. The backend stores your `grantId` under your user’s Nylas integration.
5. Verify grants in Nylas Dashboard → Grants.

Troubleshooting redirect URIs:

- Check the browser address bar for your actual host and port; ensure the same value is configured in `NYLAS_REDIRECT_URI` and in Nylas Dashboard.
- Logs print generated auth URL and errors in token exchange (`NylasIntegrationService`).

## Email API Endpoints (v3)

All endpoints are JWT-protected and versioned under `/api/v1`.

- Generate auth URL (existing):
  - `GET /api/v1/user-integrations/auth?integration=nylas`
- OAuth redirect handler (existing):
  - `GET /api/v1/user-integrations/redirect`

Email:

- List emails:
  - `GET /api/v1/nylas/emails?limit=10&cursor=...`
  - Response: `{ request_id, data: [...], next_cursor }`
- Send email:
  - `POST /api/v1/nylas/emails/send`
  - Body:
    ```json
    {
      "to": ["alice@example.com"],
      "subject": "Hello",
      "body": "Hi from Dravox",
      "cc": ["cc@example.com"],
      "bcc": ["bcc@example.com"],
      "attachments": ["<attachment-id>"],
      "replyToMessageId": "<message-id>"
    }
    ```
- Reply to a message:
  - `POST /api/v1/nylas/emails/reply`
  - Body:
    ```json
    {
      "messageId": "<message-id>",
      "body": "Reply text",
      "to": ["recipient@example.com"]
    }
    ```

## Frontend Integration

- A simple logger is wired in `packages/frontend/src/pages/inbox.vue` that calls `listEmails()` on mount.
- To use in UI, replace the console logging with rendering of returned `data` items (subject, snippet, from, to, date, unread, etc.).
- Frontend service located at `packages/frontend/src/services/useNylasEmailService.ts` exposes `listEmails` and `sendEmail` helpers.

## Developer Tips

- Check backend logs for request IDs printed by `NylasEmailService` when listing/sending.
- If you change the dev host/port, update both `TW_FRONTEND_URL` and `NYLAS_REDIRECT_URI` accordingly.
- Data residency: set `NYLAS_API_URI` to `https://api.eu.nylas.com/v3` if your app/data is in EU.

## Verify

1. Connect Outlook via Integrations.
2. Refresh Inbox; check browser console for Nylas messages.
3. Test `POST /api/v1/nylas/emails/send` with a valid recipient.
4. View the sent email in the recipient inbox and check Nylas Dashboard Logs/Grants for activity.
