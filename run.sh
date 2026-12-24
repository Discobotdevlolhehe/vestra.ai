#!/usr/bin/env bash

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

echo "Starting Vestra.ai..."

command_exists() {
  command -v "$1" >/dev/null 2>&1
}

if ! command_exists node; then
  echo "Error: Node.js is required. Install Node.js 24 or later." >&2
  exit 1
fi

if ! command_exists npm; then
  echo "Error: npm is required." >&2
  exit 1
fi

if ! command_exists docker; then
  echo "Error: Docker is required. Install Docker and start Docker Engine." >&2
  exit 1
fi

if ! docker info >/dev/null 2>&1; then
  echo "Starting Docker..."
  if command_exists service; then
    service docker start >/dev/null 2>&1 || true
  fi

  for _ in $(seq 1 30); do
    if docker info >/dev/null 2>&1; then
      break
    fi
    sleep 2
  done

  if ! docker info >/dev/null 2>&1; then
    echo "Error: Docker engine is not ready. Start Docker and try again." >&2
    exit 1
  fi
fi

echo "Starting PostgreSQL..."
docker compose up -d postgres

echo "Installing dependencies..."
if [[ ! -d api/node_modules ]]; then
  npm install --prefix api
fi
if [[ ! -d web/node_modules ]]; then
  npm install --prefix web
fi

if [[ ! -f api/.env ]]; then
  cp api/.env.example api/.env
  echo "Created api/.env from api/.env.example."
  echo "Configure JWT_SECRET and GEMINI_API_KEY before using authentication or Gemini."
fi

export DATABASE_URL="postgresql://vestra:vestra@localhost:5432/vestra_ai"

echo "Generating Prisma client..."
npm run db:generate --prefix api

echo "Applying database migrations..."
npm run db:deploy --prefix api

API_PID=""
WEB_PID=""

cleanup() {
  echo ""
  echo "Stopping Vestra.ai processes..."

  if [[ -n "$API_PID" ]]; then
    kill "$API_PID" >/dev/null 2>&1 || true
  fi
  if [[ -n "$WEB_PID" ]]; then
    kill "$WEB_PID" >/dev/null 2>&1 || true
  fi

  wait "$API_PID" "$WEB_PID" 2>/dev/null || true
  echo "Vestra.ai processes stopped."
}

trap cleanup EXIT INT TERM

echo "Starting API at http://localhost:3000..."
(cd api && exec node node_modules/tsx/dist/cli.mjs watch src/index.ts) &
API_PID=$!

echo "Starting web app at http://localhost:5173..."
(cd web && exec node node_modules/vite/bin/vite.js --host 127.0.0.1) &
WEB_PID=$!

sleep 3

if command_exists xdg-open; then
  xdg-open "http://localhost:5173" >/dev/null 2>&1 || true
elif command_exists open; then
  open "http://localhost:5173" >/dev/null 2>&1 || true
fi

echo ""
echo "Vestra.ai is running."
echo "Web: http://localhost:5173"
echo "API: http://localhost:3000"
echo "Press Ctrl+C to stop."

wait "$API_PID" "$WEB_PID"
