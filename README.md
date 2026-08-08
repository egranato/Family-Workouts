# Family Workout Tracker

A simple CRUD app for tracking family workouts. Go API + SQLite, deployed as a Docker container behind DuskBird's existing Caddy reverse proxy. React frontend deployed separately to Firebase Hosting.

## Architecture

- **API**: Go (stdlib `net/http`), SQLite (`modernc.org/sqlite`, pure Go, no CGO), JWT auth.
- **Users**: admin-only creation — there's no public sign-up. The first admin account is seeded from `ADMIN_USERNAME`/`ADMIN_PASSWORD` on first startup (only when the `users` table is empty), and the admin creates further family accounts via `POST /admin/users`.
- **Frontend**: React + Vite + TS, deployed to Firebase Hosting, calls the API cross-origin over HTTPS.
- **Routing**: reachable at `https://kylistran.tplinkdns.com/workouts/*`, proxied by DuskBird's Caddy (path prefix stripped before reaching the Go app — the app's own routes are mounted at root, e.g. `/sessions`, not `/workouts/sessions`).
- **Networking**: the API container joins an external Docker network `edge`, which DuskBird's `caddy` service also joins, so Caddy can reach it by container name without merging the two compose projects.

## One-time NUC setup

```powershell
docker network create edge
```

This must exist before either compose project (DuskBird or this one) is brought up, since `edge` is declared `external: true` in both.

DuskBird's `docker-compose.yml` and `Caddyfile` already have the required changes (see the `edge` network on the `caddy` service, and the `handle_path /workouts/*` block). Redeploy DuskBird (`docker compose up -d` from its directory) to pick these up — only the `caddy` container restarts.

## Deploying the API

```powershell
cp .env.example .env   # then fill in JWT_SECRET, ALLOWED_ORIGINS, ADMIN_USERNAME, ADMIN_PASSWORD
docker compose up -d --build
```

`ADMIN_USERNAME`/`ADMIN_PASSWORD` only take effect on first startup, when no users exist yet. Changing them later has no effect — use `POST /admin/users` (as the existing admin) to manage accounts after that.

No host port is published — the API is only reachable through Caddy at `/workouts/*`, or directly container-to-container on `edge`.

## Deploying the frontend

```powershell
cd web
npm install
npm run build
firebase deploy --only hosting
```

Add the resulting Hosting URL to the API's `ALLOWED_ORIGINS` env var (comma-separated) and redeploy the API if it changes.

## Local development (no Docker, no Caddy)

**API:**
```powershell
cd api
cp .env.example .env   # then fill in JWT_SECRET, ADMIN_USERNAME, ADMIN_PASSWORD
go run ./cmd/server
```

`api/.env` (gitignored) is loaded automatically on startup — vars already set in the real environment take precedence, so this doesn't interfere with the Docker deployment above. No more re-exporting env vars in every new terminal/reboot.

**Frontend:**
```powershell
cd web
npm install
npm run dev
```

`web/.env.local` already points `VITE_API_BASE_URL` at `http://localhost:8080`. Open `http://localhost:5173`.

## Data model

`users` → `workout_sessions` → `session_exercises` → `sets`. Schema lives at `api/internal/db/schema.sql`, applied idempotently on API startup.

## Verification checklist

1. `docker network inspect edge` — both `duskbird_caddy` and `workout-api` attached.
2. `curl -i https://kylistran.tplinkdns.com/` — DuskBird's root route unaffected.
3. `curl -i https://kylistran.tplinkdns.com/workouts/healthz` — `200 ok` from the Go app.
4. Log in as the seeded admin, create a family user via `POST /admin/users`, log in as that user, create a workout session, fetch it back.
5. Open the deployed Firebase Hosting URL, confirm login + CRUD works in-browser (check CORS headers in DevTools).
