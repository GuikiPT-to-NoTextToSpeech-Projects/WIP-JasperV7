# Jasper v7

Jasper v7 is the Sapphire/Discord.js rewrite of Jasper, built around plugin-owned commands, services, database schema, and API routes. The bot uses TypeScript, Sapphire Framework, Discord.js v14, Drizzle ORM, PostgreSQL, local daily log files, and an always-on Sentry plugin.

## Requirements

- Node.js compatible with the pinned dependencies
- pnpm
- PostgreSQL
- A Discord bot token and application configured for slash commands

## Setup

Install dependencies:

```sh
pnpm install
```

Create `src/.env` with the required values:

```env
DISCORD_TOKEN=your-bot-token
DATABASE_URL=postgres://user:password@localhost:5432/jasper
OWNERS=123456789012345678
```

Optional integrations:

```env
API_BASE_URL=http://localhost:4000
API_PORT=4000
APPLICATION_COMMAND_BULK_OVERWRITE=true
DASHBOARD_API_TOKEN=shared-secret-used-by-dashboard
GEMINI_API_KEY=
LOG_DIR=logs
LOG_RETENTION_DAYS=14
SENTRY_DSN=
SENTRY_ENVIRONMENT=development
SENTRY_RELEASE=jasperv7@7.0.0
SENTRY_TRACES_SAMPLE_RATE=0
VIRUSTOTAL_API_KEY=
```

`APPLICATION_COMMAND_BULK_OVERWRITE` defaults to `true` in development and `false` in production. Keep it enabled while developing command changes; leave it disabled in production unless you intentionally want Sapphire to bulk-overwrite all application commands.

## Database

Generate a migration after schema changes:

```sh
pnpm db:generate
```

Apply migrations:

```sh
pnpm db:migrate
```

Open Drizzle Studio when you need to inspect data locally:

```sh
pnpm db:studio
```

## Running

Build and run once:

```sh
pnpm build
pnpm start
```

Run the build-then-start development flow:

```sh
pnpm dev
```

Watch TypeScript and restart after successful builds:

```sh
pnpm watch:start
```

## Validation

Useful checks before shipping changes:

```sh
pnpm format:check
pnpm typecheck
pnpm deprecations:check
pnpm build
pnpm validate
```

`pnpm deprecations:check` scans the TypeScript project for code that uses symbols marked with `@deprecated`. `pnpm validate` currently runs formatting, type-checking, deprecation checks, and the production TypeScript build. Automated tests are intentionally not part of the script yet.

## Operations

Jasper runs a startup preflight before logging in. It checks required environment values, optional integrations, and database readiness, then logs warnings for anything missing.

The core API plugin exposes lightweight operational routes:

- `GET /health` returns process uptime and a basic alive signal.
- `GET /ready` checks Discord readiness, database readiness, and plugin lifecycle status.
- `GET /status` reports environment, uptime, guild count, command count, and plugin lifecycle state.

Graceful shutdown handles `SIGINT`, `SIGTERM`, uncaught exceptions, and unhandled rejections. Shutdown stops plugins, destroys the Discord client and database pool, flushes Sentry, and closes local log files.

## Logging And Sentry

Console output is mirrored to daily local files in `logs/YYYY-MM-DD.log`. Old daily files are removed after the configured retention window. `LOG_RETENTION_DAYS` is capped at 14 days.

Sentry lives in the always-on `sentry` plugin. Set `SENTRY_DSN` to enable reporting. Optional settings are `SENTRY_ENVIRONMENT`, `SENTRY_RELEASE`, and `SENTRY_TRACES_SAMPLE_RATE`.

## Plugins

Features are grouped by plugin under `src/plugins`. Core, owner, and Sentry are always-on. Guild-toggleable plugins register their own commands, listeners, routes, services, and schema. Runtime plugin lifecycle status is visible through `/status`, `/ready`, and the core status service.

Core services include command blacklisting, audit logging, and in-memory cooldowns. Audit logs are stored in PostgreSQL and can be viewed in Discord with `/audit-log` by members with Manage Server permission.

## Dashboard

The Next.js, React, and Material UI dashboard lives in [apps/dashboard](apps/dashboard). The dashboard uses Discord OAuth in the Next.js app while keeping plugin configuration, permission checks, and writes inside Jasper's bot-side API. The architecture is documented in [DASHBOARD.md](DASHBOARD.md).

Create `apps/dashboard/.env.local` with:

```env
DISCORD_CLIENT_ID=your-discord-application-id
DISCORD_CLIENT_SECRET=your-discord-application-secret
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=generate-a-long-random-secret
JASPER_API_BASE_URL=http://localhost:4000
JASPER_DASHBOARD_API_TOKEN=shared-secret-used-by-dashboard
```

`JASPER_DASHBOARD_API_TOKEN` must match `DASHBOARD_API_TOKEN` from `src/.env`.

Run the dashboard during development:

```sh
pnpm dashboard:dev
```

Build and type-check it explicitly:

```sh
pnpm dashboard:typecheck
pnpm dashboard:build
```
