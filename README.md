# PoolRide

PoolRide is a carpooling platform. Drivers publish rides with their vehicle, and passengers search for rides between two localities and book seats.

The project is **API-first**: [`openapi/openapi.yaml`](openapi/openapi.yaml) is the single source of truth. The server implements it, and the client's TypeScript types are generated from it.

## Features

| Area | What it does |
|---|---|
| **Auth** | Register, login, token refresh with rotation and reuse detection, logout, forgot and reset password, change password |
| **Users** | Your profile (name, phone, bio), public profiles that hide email and phone |
| **Vehicles** | Add, edit, and delete your vehicles, chosen from a make and model catalog. Registration numbers are validated and normalized |
| **Places** | Locality search for India (cities, towns, villages, suburbs), with reverse lookup |
| **Rides** | Publish a ride with pickup, drop-off, date and time, price, and seats. Search by location, radius, date, and seats. Cancel your ride |
| **Bookings** | Book seats (instant confirmation), cancel a booking, view passengers as the driver, view your bookings |
| **Admin** | Search all users, suspend or unsuspend accounts, cancel any ride or booking with a reason, manage the vehicle catalog, view the audit log |

Driver and passenger phone numbers are shown only to the driver and to confirmed passengers.

## Tech stack

- **Contract:** OpenAPI 3.1, with `openapi-typescript` for client types
- **Server:** Node.js 22, TypeScript, Fastify 5, Zod 4, Drizzle ORM, `jose` (JWT), Vitest
- **Database:** PostgreSQL 16 with PostGIS 3.4 (geography distance search)
- **Client:** React 19, Vite, React Router, TanStack Query
- **Places data:** Photon (OpenStreetMap). The public demo is used by default
- **Email:** Mailpit in development, any SMTP server in production
- **Infrastructure:** Docker Compose, nginx (serves the client and proxies the API)

## Project structure

```
openapi/            API contract (source of truth)
server/             Node.js API
  src/modules/      One folder per feature: admin, auth, bookings, health, places,
                    rides, users, vehicles
                    (<name>.table.ts, .schema.ts, .repository.ts, .service.ts, .routes.ts, .test.ts)
  src/db/           Database connection, migrations runner, demo seed
  src/plugins/      Authentication, error handling, API docs
  src/test/         Test helpers and the test-database setup
  drizzle/          SQL migrations
client/             React app
  src/app/          Router and providers
  src/modules/      API calls and React Query hooks per feature
  src/pages/        Screens, including admin screens under pages/admin
  src/lib/api/      API client and the generated schema.ts
docker-compose.yml  Runs the whole stack
```

## Running with Docker (recommended)

**Requirements:** Docker Desktop (or Docker Engine with the Compose plugin).

```bash
docker compose up --build -d
```

The first start builds the images and applies the database migrations. The migrate job also loads the starting vehicle catalog. Check that everything is running:

```bash
docker compose ps
```

| Service | URL | Purpose |
|---|---|---|
| Web app | http://localhost:5173 | The PoolRide app |
| API | http://localhost:5173/api/v1 | REST API, through the web proxy |
| API docs | http://localhost:5173/docs | Swagger UI for the OpenAPI contract |
| Health | http://localhost:5173/api/v1/health/ready | Database and PostGIS check |
| Mailpit | http://localhost:8025 | Catches all outgoing email (reset links) |
| Adminer | http://localhost:8080 | Database browser |
| PostgreSQL | `localhost:5432` | Database, for desktop tools |

Adminer login: System `PostgreSQL`, Server `db`, Username `poolride`, Password `poolride`, Database `poolride`.

### Demo accounts

Create them once the stack is up, using the seed script (see [Database](#database)):

| Role | Email | Password |
|---|---|---|
| Super admin | `admin@poolride.local` | `Admin@12345` |
| Driver (owns a vehicle) | `driver@poolride.local` | `Demo@12345` |
| Passenger | `passenger@poolride.local` | `Demo@12345` |

These accounts exist only for local development.

### Stopping and resetting

```bash
docker compose down          # stop, keep data
docker compose down -v       # stop and delete all data (database volume)
```

## Running without Docker

Start PostgreSQL with PostGIS first. The compose file's `db` service is the easiest way to do that:

```bash
docker compose up -d db
```

Then in two terminals:

```bash
# Terminal 1: API on http://localhost:4000
cd server
npm install
cp .env.example .env         # PowerShell: Copy-Item .env.example .env
npm run db:migrate
npm run db:seed              # demo accounts, optional
npm run dev

# Terminal 2: web app on http://localhost:5173 (proxies /api and /docs to :4000)
cd client
npm install
npm run dev
```

## Configuration

The API reads its settings from environment variables, validated at startup. See [`server/.env.example`](server/.env.example) for the full list.

| Variable | Default | Notes |
|---|---|---|
| `DATABASE_URL` | `postgres://poolride:poolride@localhost:5432/poolride` | PostgreSQL with PostGIS |
| `JWT_SECRET` | dev-only value | Required in production (at least 32 characters). The server refuses to start in production with the dev value |
| `JWT_ACCESS_TTL_MINUTES` | `15` | Access token lifetime |
| `REFRESH_TOKEN_TTL_DAYS` | `30` | Refresh token lifetime |
| `PASSWORD_RESET_TTL_MINUTES` | `30` | Reset link lifetime |
| `PUBLIC_WEB_URL` | `http://localhost:5173` | Used to build reset links |
| `MAIL_TRANSPORT` | `console` | `console` logs emails. `smtp` sends them |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | | Required when `MAIL_TRANSPORT=smtp` |
| `PHOTON_BASE_URL` | `https://photon.komoot.io` | Place data. Point it at a self-hosted Photon in production |
| `CORS_ORIGIN` | `http://localhost:5173` | Comma-separated list of allowed origins |
| `TRUST_PROXY` | `false` | Set to `true` behind nginx, so rate limits use the real client IP |

Never commit a real `.env` file. The `.gitignore` already excludes it.

## Database

- **Migrations** are SQL files in `server/drizzle/`. They run on every start through the `migrate` service, or with `npm run db:migrate`.
- **Starting vehicle catalog** is seeded by the migration step. It only adds missing entries, so it is safe to run on every deploy. After that, admins manage the catalog in the app.
- **Demo data** comes from `npm run db:seed`. It creates the demo accounts and a vehicle for the demo driver. It refuses to run when `NODE_ENV=production`. Because compose sets `NODE_ENV=production`, run it from the host, not inside the container:

  ```powershell
  # PowerShell, from server/
  $env:DATABASE_URL="postgres://poolride:poolride@localhost:5432/poolride"
  npm run db:seed
  ```

  ```bash
  # bash, from server/
  DATABASE_URL=postgres://poolride:poolride@localhost:5432/poolride npm run db:seed
  ```

- **Changing the schema:** edit the `*.table.ts` files, then run `npm run db:generate` in `server/` to create a migration. Review the generated SQL before committing.

## Changing the API

1. Edit [`openapi/openapi.yaml`](openapi/openapi.yaml).
2. Regenerate the client types: `cd client && npm run api:types`.
3. Update the server route, schema, and service to match.
4. Run the tests.

## Testing

```bash
cd server
npm test                     # unit tests only
```

Integration tests need a PostgreSQL database with PostGIS. They write data, so use a database that is not used for demos. Create a separate test database once:

```bash
docker compose exec db psql -U poolride -d poolride -c "CREATE DATABASE poolride_test;"
```

Then run the full suite against it:

```powershell
# PowerShell
$env:TEST_DATABASE_URL="postgres://poolride:poolride@localhost:5432/poolride_test"
npm test
```

```bash
# bash
TEST_DATABASE_URL=postgres://poolride:poolride@localhost:5432/poolride_test npm test
```

The setup runs migrations on the test database before any test starts. The integration tests cover auth flows, users, vehicles, rides, bookings (including a concurrency test for the last seat), and admin actions.

Other checks:

```bash
cd server && npm run typecheck && npm run build
cd client && npm run typecheck && npm run build
```

## Admin

Admins have the `admin` role. There is no endpoint to create admins yet, so promote an account in the database or use the demo seed.

- Suspending an account signs it out everywhere and refuses its access tokens on the next request. Rides by a suspended driver are hidden from search. Existing bookings are not cancelled automatically.
- Every admin action writes an audit row with the reason. Admins cannot suspend themselves or other admins.

## Known limitations

- Search returns at most 50 rides and has no pagination yet.
- There are no notifications. Passengers are not told when a ride is cancelled.
- There is no accept or reject step for bookings. Booking is instant.
- Places use the public Photon demo, which is for fair use only. Self-host it for production.
- Email verification at sign-up is not implemented.

## Production checklist

- Set a unique `JWT_SECRET` and a strong database password.
- Set `NODE_ENV=production`, `TRUST_PROXY=true` behind a proxy, and a real `CORS_ORIGIN`.
- Replace `MAIL_TRANSPORT=console` with a real SMTP server.
- Self-host Photon for place search.
- Serve the web app and API over HTTPS.
- Do not publish the database port, Adminer, or Mailpit.
- Do not run the demo seed.
