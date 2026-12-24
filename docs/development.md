# Development setup

## Prerequisites

- Node.js 24 or later and npm 11 or later.
- Docker Desktop (Windows/macOS) or Docker Engine (Linux), running.
- PostgreSQL is started locally through `docker compose`.
- Gemini credentials are optional; chat requires a valid server-side
  `GEMINI_API_KEY`.

## Environment

The API uses `api/.env` when its npm script runs from the `api` directory. From
the repository root:

```powershell
Copy-Item api/.env.example api/.env
```

Set `JWT_SECRET` to a long, random, unique value and leave `GEMINI_API_KEY`
empty unless you intend to test chat. `DATABASE_URL` in the example points at
the local Compose database. Do not copy the example database password or
placeholder JWT secret to a deployed environment.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `PORT` | API HTTP port (default `3000`) |
| `CORS_ORIGIN` | Allowed browser origin (default `http://localhost:5173`) |
| `JWT_SECRET` | Server-only JWT signing key; replace the example |
| `GEMINI_API_KEY` | Optional server-only Gemini key |

Do not put server secrets in Vue source, public assets, mobile bundles, or
`VITE_*` variables. The local credentials file is ignored by Git; never copy or
commit it as part of setup.

## Install and start

```powershell
docker compose up -d postgres
Copy-Item api/.env.example api/.env
npm ci --prefix api
npm ci --prefix web
npm run db:generate
npm run db:deploy --prefix api
npm run dev
```

If `api/.env` already exists, do not overwrite it with `Copy-Item`; check its
configuration locally. The root dev script starts both applications. To run
them separately, use `npm run dev --prefix api` and `npm run dev --prefix web`
in separate terminals. The web server is at `http://localhost:5173`; the API is
at `http://localhost:3000`.

`run.ps1` (PowerShell) and `run.sh` (Bash) automate local startup, dependency
installation when missing, Prisma Client generation, and migration deployment.
Read the launcher before using it; it starts Docker and local development
servers.

## Database workflow

- `npm run db:generate` generates Prisma Client from
  `api/prisma/schema.prisma`.
- `npm run db:deploy --prefix api` applies committed migrations in a deployed
  or fresh database without creating migrations.
- `npm run db:migrate --prefix api` runs Prisma's development migration flow;
  use it when changing the schema during development, then commit the resulting
  migration with the schema change.

Do not run migrations against a database until you have checked the effective
`DATABASE_URL` and confirmed it is the intended development database. Never use
production data for local tests.

The rebrand changes the Compose database/user defaults, Compose volume name,
browser token key, and Android application ID. Existing local databases and
Android installations are not migrated automatically; back up any local data
before switching and sign in again in the renamed app.

## Build and test

```powershell
npm run build
npm test
npm run db:generate
```

The root build runs the API TypeScript compiler and the web TypeScript/Vite
production build. The root test script runs the API Vitest suite. There is no
web test script today. The existing API tests do not use a live PostgreSQL
database, so they do not validate persistence or migrations.

## Native packaging

The Android Capacitor project lives in `web/android`; Android Studio, a JDK,
Android SDK, and a hosted API address are needed for a release build. Capacitor
WebView calls do not use the Vite development proxy. Configure a production API
base URL and secure token storage before distributing a mobile app. iOS project
generation and builds require macOS and Xcode. Native build and device testing
are not part of the currently passing verification set.

## Troubleshooting

- **Docker cannot connect:** Start Docker Desktop/Engine, wait for it to become
  ready, then retry `docker compose up -d postgres`.
- **Database connection fails:** Check PostgreSQL readiness and ensure the
  API's `DATABASE_URL` points to the local Compose database.
- **Prisma client missing or stale:** Run `npm run db:generate` after installing
  API dependencies or changing the Prisma schema.
- **Gemini chat fails:** Check the API server's `GEMINI_API_KEY`, provider
  access, and quota. Other application features do not need Gemini.
- **CORS errors:** Set `CORS_ORIGIN` to the exact browser origin and restart
  the API.
