# Jasper Dashboard Architecture

This dashboard should be a separate Next.js application that talks to Jasper through a small authenticated API surface in the bot process. The bot already owns the plugin registry, Discord client, guild cache, services, and database, so it should remain the source of truth for permissions and configuration writes.

## Recommended Shape

```text
jasperv7/
  src/                         # Sapphire bot and plugin runtime
    plugins/
      core/routes/dashboard/    # shared dashboard API routes
      support/routes/dashboard/ # plugin-owned dashboard API routes
      moderation/routes/dashboard/
  apps/
    dashboard/                  # Next.js + React dashboard app
    discohook-editor/           # Vite-hosted Discohook editor iframe for support tags
  packages/
    dashboard-contracts/        # optional shared TypeScript DTOs later
```

`pnpm-workspace.yaml` includes the bot package, dashboard app, and future shared packages:

```yaml
packages:
    - .
    - apps/*
    - packages/*
```

## Auth Flow

Use Discord OAuth2 in the Next.js app, not directly in the bot route handlers.

1. The browser signs in through Next.js using Discord OAuth2 authorization code flow.
2. Request `identify` and `guilds` scopes.
3. Next.js stores the session in an encrypted, httpOnly cookie.
4. Browser requests go only to Next.js routes.
5. Next.js calls Jasper's internal API with a server-side shared secret, for example `DASHBOARD_API_TOKEN`.
6. Jasper receives the Discord user id from the trusted Next.js backend and computes guild permissions itself from Discord.js.

This keeps Discord access tokens out of the bot API and avoids trusting browser-submitted permission data.

## Permission Model

Jasper should evaluate dashboard access on the bot side because it already has the Discord client and `GuildAccessPolicyService`.

For a guild dashboard request, Jasper should:

1. Fetch or read the guild from `client.guilds`.
2. Fetch the member for the authenticated Discord user id.
3. Compute `hasManageGuild` from `member.permissions`.
4. Pass `userId`, member role ids, and `hasManageGuild` into `container.services.guildConfig.accessPolicy.canUseFeature`.

Use `ManageGuild` as the default write permission for dashboard configuration. Plugins can opt into more specific read or write policies using the existing role/user/channel bucket model.

## Plugin Dashboard Contract

Extend plugin metadata with dashboard-specific capability information instead of hard-coding every plugin in one central controller.

```ts
interface JasperPluginDashboardManifest {
	configurable: boolean;
	readPolicy?: GuildAccessPolicy;
	writePolicy?: GuildAccessPolicy;
	navLabel?: string;
	summary?: string;
}
```

The existing `JasperPluginManifest` can later gain an optional field:

```ts
dashboard?: JasperPluginDashboardManifest;
```

Dashboard list pages should combine:

- `container.plugins.listManifests()` for plugin identity.
- `container.services.guildConfig.config.listPluginStates(guildId)` for per-guild enablement.
- `container.plugins.listStatuses()` for runtime health.
- A permission evaluation for the current user to decide `visible`, `canRead`, and `canConfigure`.

## API Boundaries

Start with a small shared dashboard API under the core plugin:

```text
GET   /dashboard/me
GET   /dashboard/guilds
GET   /dashboard/guilds/:guildId
GET   /dashboard/guilds/:guildId/plugins
PATCH /dashboard/guilds/:guildId/plugins/:pluginId
```

Then let plugins own their detailed configuration routes:

```text
GET   /dashboard/guilds/:guildId/plugins/support/settings
PATCH /dashboard/guilds/:guildId/plugins/support/settings
GET   /dashboard/guilds/:guildId/plugins/moderation/settings
PATCH /dashboard/guilds/:guildId/plugins/moderation/settings
```

Each plugin route should validate access with a small shared helper before reading or writing settings.

## Next.js UI Shape

The Next.js app should use server-side route handlers as a backend-for-frontend:

```text
apps/dashboard/src/app/
  login/page.tsx
  guilds/page.tsx
  guilds/[guildId]/layout.tsx
  guilds/[guildId]/plugins/page.tsx
  guilds/[guildId]/plugins/[pluginId]/page.tsx
  api/auth/[...nextauth]/route.ts
  api/jasper/[...path]/route.ts
```

Tailwind CSS should be used for the dashboard shell, guild switcher, plugin list, status chips, settings forms, and save/reset flows. The first usable screen after login should be the guild selector filtered to guilds where the user can access Jasper settings.

## Support Tag Editor

Support tags use a vendored, modified Discohook editor under `apps/discohook-editor`. The dashboard embeds it in an iframe and communicates through `postMessage`:

- Dashboard sends `jasper:discohook:init` with the selected tag's single-message payload.
- The editor sends `jasper:discohook:change` and `jasper:discohook:submit` with Discohook message data.
- Dashboard converts the first Discohook message into `support_tags.message_data` and saves through the existing support tag API.

Run both apps during local dashboard work:

```bash
pnpm discohook-editor:dev
pnpm dashboard:dev
```

The dashboard iframe defaults to `http://localhost:5173`. Override it with `NEXT_PUBLIC_DISCOHOOK_EDITOR_URL` in `apps/dashboard/.env.local` when the editor is hosted elsewhere.

## Implementation Order

1. Add Next.js + MUI under `apps/dashboard` and configure pnpm workspaces.
2. Add Discord OAuth in Next.js with `identify` and `guilds` scopes.
3. Add Jasper internal dashboard auth middleware for `DASHBOARD_API_TOKEN`.
4. Add a shared bot-side helper for current-user guild permission evaluation.
5. Add core dashboard routes for guild and plugin listing.
6. Add plugin enable/disable mutation using `GuildConfigService.setPluginEnabled`.
7. Add plugin-specific settings APIs one plugin at a time, starting with `support` or `moderation`.
8. Add matching MUI pages for plugin summaries and configuration forms.

## Security Notes

- Never expose the bot token or Jasper internal API token to the browser.
- Do not trust the OAuth `guilds` permissions field for writes; recompute permissions in Jasper.
- Use CSRF protection or same-site strict cookies for browser-to-Next requests.
- Audit dashboard writes through the existing core audit service.
- Return permission-filtered data, not hidden-but-present plugin config.
