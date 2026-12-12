# FitFlow-App

All-in-one fitness, lifestyle, mobile-phone, and smartwatch app.

Picking this up fresh, or getting ready to deploy it for real? Start
with `docs/LAUNCH_READINESS.md` — what's built, what's still needed
before a real production deploy, and what's been deliberately deferred
(and why).

## Backend API

A TypeScript/Express/Prisma/PostgreSQL API lives at the repo root:

- `prisma/schema.prisma` — the canonical data model (see
  `docs/architecture/canonical-schema-decisions.md` for how it reconciles
  three previously-incompatible schema drafts).
- `src/auth/`, `src/rbac/` — JWT authentication, role-based access
  control, and refresh-token rotation with reuse detection.
- `src/repositories/`, `src/validation/`, `src/middleware/` — the
  repository pattern and Zod request validation.
- `src/routes/` — the full HTTP surface (see `openapi/openapi.yaml`),
  covering essentially every model in the canonical schema:
  - **Identity & auth**: register/login/refresh/logout, forgot-password/
    reset-password (`src/lib/email.ts`; see its own comment and the
    Operations section below), `GET /v1/users/me`
    (the caller's own id/email/roles — roles are never in the JWT itself,
    see token.service.ts), member profile read/update, admin user
    deletion, and admin role grant/revoke (`POST`/`DELETE
    /v1/admin/users/:id/roles[/:code]`) — registration always assigns
    USER alone, so this is the only way any account becomes a COACH or
    additional ADMIN. Guards against locking an account out entirely
    (can't remove a user's last role) and against an admin locking
    *themselves* out (can't remove their own ADMIN role — a different
    admin still can).
  - **Extended profile**: app preferences, health/nutrition targets,
    allergies, medical notes (self/ADMIN only).
  - **Training**: the exercise catalog, coach/AI-authored workout plan
    templates, single-shot ad-hoc workout logging (with a real
    find-or-create Exercise lookup and full session→exercise→set write),
    and a live workout-session flow — start (optionally from a plan
    template), add exercises, log each completed set as you go, then
    complete or cancel — sharing the same WorkoutSession table as the
    ad-hoc log.
  - **Nutrition**: meal plans, grocery plans (with a server-computed
    estimated total), and ad-hoc nutrition logs.
  - **Coaching**: coach↔client assignments, both directions.
  - **Gyms**: the gym catalog and check-ins (verified check-ins earn
    points and advance a streak; unverifiable manual ones don't).
  - **Progress**: streaks, gamification (badges/achievements — always
    system-awarded, never client-authored), and daily wearable sync.
- `openapi/openapi.yaml` — the spec for everything above, validated with
  `@apidevtools/swagger-parser` after every change.
- `docs/artifacts/` — every original design/spec/code artifact, preserved
  verbatim, that this backend was consolidated from.
- `src/lib/cors.ts` — the browser-origin allowlist (`CORS_ALLOWED_ORIGINS`)
  backing the web dashboard below; every non-browser client (mobile apps,
  curl, server-to-server) is unaffected by it either way.

Every list/create/update/delete endpoint scoped to a member follows the
same rule: a plain user can only ever act on their own rows; ADMIN can
act on anyone's; COACH can act on their own and, where it makes product
sense (viewing logs, listing/reading clients' data), on their *actual*
clients' — enforced by checking for an active `CoachAssignment` row
(`src/rbac/member-scope.ts`), not just the COACH role, so a coach with no
assignment to a member has no more access than a stranger. Becoming a
client's coach requires the client's consent, not just the coach's
say-so: `POST /v1/coach/assignments` creates a COACH-initiated
assignment as `pending`, and only the client (or an ADMIN) can PATCH it
to `active` — a coach can never self-activate their own request, or
they could otherwise grant themselves access to any member by simply
naming them. Writes to another member's preferences, health targets, or
wearable data are ADMIN-only even for their coach. A resource id that
exists but isn't the caller's returns 404, never 403 — existence is
never disclosed to a caller with no relationship to it.

Every route above (and the schema/migration/seed/Docker pieces below) has
been exercised against a real running Postgres instance — not just the
mocked Jest suite — including a full fresh-registration walkthrough that
hits every GET endpoint in the API.

### Running locally

```bash
cp .env.example .env   # fill in JWT_ACCESS_SECRET and REFRESH_TOKEN_PEPPER
npm ci
npm run prisma:generate
docker compose up -d postgres
npm run prisma:migrate:dev
npm run seed
npm run dev
```

`npm run seed` (`prisma/seed.ts`) creates one account per role, all with
password `demo-password-123`, plus a populated dashboard for the
member/coach pair (an active coaching relationship, a goal, a workout
streak, a gym check-in) so the web dashboard isn't a blank slate on
first login:

| Email | Role |
|---|---|
| `admin@fitflow.example` | ADMIN |
| `coach@fitflow.example` | COACH |
| `member@fitflow.example` | USER |

Safe to re-run — every seeded row is keyed by email/name (upsert) or a
"does this already exist" check first, so running it again resets the
demo data to these known values rather than duplicating rows or leaving
stale state from earlier manual testing against the same database.

### Running the full stack (API + Postgres + dashboard) in Docker

```bash
docker compose up --build
```

Brings up Postgres, the API (`http://localhost:3000`), and the web
dashboard (`http://localhost:8080`) together, already pointed at each
other (`CORS_ALLOWED_ORIGINS` / `VITE_API_BASE_URL` in
`docker-compose.yml`).

### Tests

```bash
npm test
```

### Operations

`npm run prune-refresh-tokens` deletes `RefreshToken` rows once they're
well past their own expiry (see `prisma/prune-refresh-tokens.ts` and
`REFRESH_TOKEN_PRUNE_GRACE_DAYS` in `.env.example`). Nothing in the app
itself ever deletes a row from this table — login and refresh only ever
add one, and rotation/logout/reuse-detection only ever mark one
`revokedAt` — so without this, the table grows by roughly one row per
login or token refresh, forever. Not part of request-serving code and
not run automatically; run it on a schedule from whatever your
deployment already uses for periodic jobs, e.g. a crontab entry running
it daily:

```
0 3 * * * cd /path/to/app && npm run prune-refresh-tokens >> /var/log/fitflow-prune.log 2>&1
```

or the equivalent scheduled/cron job resource in your orchestrator
(a Kubernetes `CronJob`, an ECS scheduled task, etc.) pointed at the
same image with the same `DATABASE_URL`.

**Password-reset email**: set `SMTP_HOST`/`SMTP_PORT`/`SMTP_USER`/
`SMTP_PASS`/`SMTP_FROM` (see `.env.example`) to actually send reset
emails through a real SMTP provider (Gmail App Password, SendGrid,
Mailgun, Postmark, AWS SES's SMTP interface, a self-hosted relay — any
of them work, since this is plain SMTP, not a vendor SDK) — also set
`PASSWORD_RESET_URL_BASE` to your deployed dashboard's own origin, not
the `localhost:5173` default. Leave `SMTP_HOST` unset and the feature
still works end to end; the reset link is just logged to the server's
own console instead of emailed, which is enough for local dev and is
exactly what CI's E2E suite relies on (see `ENABLE_TEST_ONLY_ENDPOINTS`
in `.env.example` — never set that one outside CI/local test runs).

## Web Dashboard

`web/` is a separate React + TypeScript + Vite app — the admin/coach
management UI for this API (member directory, gym and exercise catalog
management, a coach's client roster and public profile, plus every
member's own read-only workout/nutrition log history). See
`web/README.md` for what it covers, its auth model, and how to run or
build it; it's a distinct `npm` project with its own dependencies and
CI job, not part of the backend's `npm` workspace. Day-to-day log
*entry* (workouts, meals, etc.) is left to a mobile client — see that
README for why.
