# Vestra.ai

Vestra.ai is a wardrobe and outfit-planning application. It pairs a Vue 3 web
client with a TypeScript/Express API, PostgreSQL, and Prisma. The API can also
use Gemini for wardrobe-grounded style chat. Capacitor provides an Android
project for packaging the web client.

> **Project status:** This is an early-stage MVP, not a production-ready service.
> The API and web app build, and the existing API tests pass. Several advertised
> milestones are only partly implemented; database-backed flows, a live Gemini
> connection, and native builds have not been verified in this workspace. See
> [the verification report](./docs/verification.md) and
> [milestone status](./milestones.txt) before relying on a feature.

## What works today

- Email/password registration and login, bcrypt password hashes, and JWT-based
  API authentication.
- A style profile and wardrobe item create, read, update, and delete API.
- Deterministic outfit-plan generation from available wardrobe items, plus
  accept/reject actions and outfit history.
- Optional Gemini chat using the user's wardrobe and profile as context.
- Purchase-gap suggestions and a purchase wishlist API.
- Notification preferences, in-app notification records, and an in-process
  scheduled-job poller.
- Account JSON export and account deletion.
- A Vue web interface, with an Android Capacitor project in `web/android`.

Important current limitations: wardrobe and inspiration image upload/storage,
image-based AI tagging, outfit swapping/rescheduling, push notifications,
quiet-hours enforcement, calendar integration, password recovery, offline sync,
and production backup automation are not implemented. The planner is
deterministic rather than AI-generated. iOS project generation requires macOS
and Xcode. See [production gaps](./docs/architecture.md#current-limitations).

## Technology

| Area | Technology |
| --- | --- |
| Web | Vue 3, TypeScript, Vite |
| API | Node.js, Express 5, TypeScript |
| Validation and persistence | Zod, Prisma, PostgreSQL 17 |
| Authentication | bcryptjs, JSON Web Tokens |
| Optional AI | Gemini API (server-side only) |
| Native packaging | Capacitor / Android |
| API tests | Vitest, Supertest |

## Get started (Windows PowerShell)

Prerequisites: Node.js 24+, npm 11+, and Docker Desktop with its engine running.

1. Start the local PostgreSQL service:

   ```powershell
   docker compose up -d postgres
   ```

2. Create the API environment file and set a strong, unique `JWT_SECRET`.
   `GEMINI_API_KEY` is optional unless you want to use chat.

   ```powershell
   Copy-Item api/.env.example api/.env
   ```

   The example config connects to the development database declared in
   `docker-compose.yml`. Do not reuse its development credentials in production.

3. Install dependencies, generate Prisma Client, and apply the checked-in
   migrations:

   ```powershell
   npm ci --prefix api
   npm ci --prefix web
   npm run db:generate
   npm run db:deploy --prefix api
   ```

4. Start the API and web app:

   ```powershell
   npm run dev
   ```

   The web app is at `http://localhost:5173`; the API is at
   `http://localhost:3000`. Vite proxies `/api` to the API during development.

The root `run.ps1` launcher automates local database startup, setup, migrations,
and both dev servers. See [development setup](./docs/development.md) for the
environment variables, manual commands, and troubleshooting. macOS/Linux users
can use `./run.sh`.

## Validate locally

From the project root:

```powershell
npm run build
npm test
npm run db:generate
```

`npm run build` type-checks/builds the API and web app. `npm test` runs the API
Vitest suite; there is currently no web test script or web test suite. Tests
that require PostgreSQL need Docker running and are not part of the present
suite. The [verification report](./docs/verification.md) records the latest
results and what remains unchecked.

## Documentation

- [Documentation index](./docs/README.md)
- [Architecture and request/data flows](./docs/architecture.md)
- [Development and environment setup](./docs/development.md)
- [API route reference](./docs/api.md)
- [Milestones and verification log](./docs/verification.md)
- [Contribution guide and pull-request workflow](./docs/CONTRIBUTING.md)
- [Security guidance](./docs/SECURITY.md)

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](./docs/CONTRIBUTING.md)
before opening a pull request. The intended workflow is: create a focused
branch, run the documented checks, open a PR for maintainer review, wait for
approval, and merge only after approval and required checks pass.

There is no `LICENSE` file yet. The project owner must choose and add a license
before distributing the code as open source; do not assume that public
availability grants permission to reuse it.
