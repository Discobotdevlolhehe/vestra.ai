# Vestra.ai architecture and how it works

## Components

```text
Browser / Capacitor WebView
        |  /api requests (Bearer JWT)
        v
Vue 3 + TypeScript + Vite (web/)
        |  Vite proxy in development
        v
Express 5 + TypeScript API (api/)
        +-- Prisma Client -- PostgreSQL
        +-- Gemini API (optional; server-side key)
```

The web client and API are separate Node.js applications. During development,
Vite proxies `/api` calls to the API. The API loads its environment from
`api/.env` when its npm script runs from `api/`. PostgreSQL is provided locally
by the root Docker Compose file. Prisma schema and checked-in migrations are
under `api/prisma/`.

## Request lifecycle

1. The Vue app calls an `/api` route. Authenticated screens send
   `Authorization: Bearer <token>`.
2. Express parses JSON, applies CORS, validates request bodies with Zod, and
   applies `requireAuth` to account-specific routes.
3. Authenticated handlers derive ownership from the verified JWT subject.
4. Prisma maps reads and writes to PostgreSQL; the API returns JSON to the
   client.

The browser currently stores the JWT in `localStorage`. This is convenient for
the MVP but is not a hardened production session design. Mobile production
clients need an explicit hosted API URL and OS-backed secure token storage.

## Authentication and accounts

Registration normalizes email, hashes passwords with bcryptjs (12 rounds),
stores a password hash, and issues a seven-day JWT signed with `JWT_SECRET`.
Login verifies the hash before issuing a token. Account export omits the
password hash. Account deletion removes the user and relies on Prisma cascade
relations for related records.

There is no password reset, email verification, OAuth, refresh-token flow, or
session revocation mechanism yet.

## Wardrobe and outfit planning

Wardrobe rows belong to a user and store item name, category, optional
attributes, season, condition, and availability. CRUD operations use Prisma and
validate incoming fields. Outfit generation selects available, non-damaged
tops and bottoms and optionally footwear; it cycles through those categories
to produce up to 14 dated plans. The algorithm is deterministic and does not
call Gemini. Plans can be marked accepted or rejected; either action records a
preference signal.

The current UI exposes adding/removing items and generating a seven-day plan.
The API also supports item updates. Image upload, outfit swapping,
rescheduling, and an immediate replacement flow are not implemented.

## Gemini chat

`POST /api/chat` stores the user message, loads that user's wardrobe, profile,
and recent outfit summaries, and sends them with the prompt to Gemini. The API
key stays in the API process and must never be placed in the web app or a
`VITE_*` variable. Assistant messages are stored on success. A missing key or
provider failure returns an API error; Gemini is not required to build or run
the rest of the application.

The MVP sends the current request and context, not a full conversational
transcript, to the provider. The API response may expose bounded provider error
detail to the authenticated caller. Configure quotas and rate limits before
any shared deployment.

## Notifications and persistence

Saving notification preferences writes daily/weekly scheduled-job rows. When
the API starts it polls due jobs every minute and creates in-app notification
records. The poller runs inside the API process, so it is not a durable or
distributed worker. Quiet-hour values are stored but ignored by the scheduler.
There is no operating-system push or calendar integration.

PostgreSQL is the persistent source of truth. The schema also includes
inspiration-board and image-related tables, but the current API does not expose
an inspiration-board or image upload workflow. The schema is not evidence that
those user-facing features are complete.

## Current limitations

- No image upload/storage implementation or authenticated image delivery.
- No automated database backup/restore, offline mode, or conflict resolution.
- No production rate limiting, email verification, password recovery, or
  refresh-token/session-revocation design.
- No push-notification provider; quiet hours are not enforced.
- No app-specific native API URL configuration or secure native token storage.
- An Android Capacitor project exists; iOS project generation/build requires
  macOS and Xcode. Neither native release build was verified in the final run.
- The repository currently has no `LICENSE` or CI workflow. Select a license
  and configure repository protections/checks before a public release.

For exact implemented routes, see [API reference](./api.md). For environment
setup and commands, see [development](./development.md).
