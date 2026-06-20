import type { LucideIcon } from 'lucide-react';
import {
  ArrowLeft,
  Bell,
  BookOpen,
  Bot,
  Cog,
  Database,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  Link as LinkIcon,
  LockKeyhole,
  MessageSquareText,
  Plug,
  Rocket,
  SearchCheck,
  ShieldCheck,
  Skull,
  Sticker,
  Terminal
} from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { LogoutButton } from '@/components/LogoutButton';
import { getDashboardConfigStatus } from '@/lib/config';
import { getDashboardSession } from '@/lib/jasper';

const botEnv = `DISCORD_TOKEN=your-bot-token
DATABASE_URL=postgres://user:password@localhost:5432/jasper
OWNERS=123456789012345678
API_PORT=4000
API_BASE_URL=http://localhost:4000
DASHBOARD_API_TOKEN=use-the-same-long-random-secret-in-dashboard
APPLICATION_COMMAND_BULK_OVERWRITE=true`;

const dashboardEnv = `DISCORD_CLIENT_ID=your-application-id
DISCORD_CLIENT_SECRET=your-oauth-client-secret
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=generate-a-long-random-secret
JASPER_API_BASE_URL=http://localhost:4000
JASPER_DASHBOARD_API_TOKEN=use-the-same-long-random-secret-as-dashboard-api-token
NEXT_PUBLIC_DASHBOARD_URL=http://localhost:3000`;

const optionalEnv = `GEMINI_API_KEY=optional-topic-ai-key
VIRUSTOTAL_API_KEY=optional-virustotal-key
SENTRY_DSN=optional-sentry-dsn
STAR_EMBEDDER_RENDER_TOKEN=optional-render-token
STAR_EMBEDDER_RENDER_BASE_URL=http://localhost:3000
LOG_DIR=logs
LOG_RETENTION_DAYS=14`;

const installCommands = `pnpm install
pnpm db:migrate
pnpm typecheck
pnpm dashboard:typecheck
pnpm dev
pnpm dashboard:dev`;

const productionCommands = `pnpm build
pnpm dashboard:build
pnpm start
pnpm --filter @jasper/dashboard start`;

const navItems = [
  ['Install', '#install'],
  ['Discord app', '#discord-app'],
  ['Environment', '#environment'],
  ['Dashboard', '#dashboard'],
  ['Plugins', '#plugins'],
  ['Commands', '#commands'],
  ['Operations', '#operations']
] as const;

const pluginDocs: PluginDoc[] = [
  {
    name: 'Core',
    icon: ShieldCheck,
    description: 'Command discovery, health routes, audit logs, command blacklist, cooldowns, and dashboard API authentication.',
    setup: [
      'Set OWNERS.',
      'Set DASHBOARD_API_TOKEN.',
      'Use /audit-log for recent admin activity.',
      'Use /command-blacklist for per-user command blocks.'
    ]
  },
  {
    name: 'Guild Config',
    icon: Cog,
    description: 'Guild prefix, plugin toggles, and reusable role, channel, and user buckets.',
    setup: [
      'Use /config panel for the full editor.',
      'Set prefixes with /settings prefixes or /config prefix.',
      'Use the dashboard for plugin toggles and access buckets.'
    ]
  },
  {
    name: 'Moderation',
    icon: SearchCheck,
    description: 'Snipe, topics, AI topics, automod checks, VirusTotal, slowmode, and YouTube subscriber tracking.',
    setup: [
      'Grant moderation plugin permissions.',
      'Set GEMINI_API_KEY for /topic-ai.',
      'Set VIRUSTOTAL_API_KEY for /virustotal.',
      'Configure topics and slowmode through /settings.'
    ]
  },
  {
    name: 'Support',
    icon: LifeBuoy,
    description: 'Support forum settings, thread helpers, rich support tags, and dashboard tag editing.',
    setup: [
      'Set the support forum channel.',
      'Set resolved and waiting tags.',
      'Grant tag-read, tag-write, tag-delete, and thread-actions.',
      'Run pnpm discohook-editor:dev for rich tag editing in local dev.'
    ]
  },
  {
    name: 'Staff Tags',
    icon: MessageSquareText,
    description: 'Staff-only prefix commands such as !lvl5 that send configured messages without /tag use.',
    setup: [
      'Enable the Staff Tags plugin.',
      'Create commands from the plugin page.',
      'Grant command usage to staff roles.',
      'Grant tag-read, tag-write, and tag-delete for dashboard library access.'
    ]
  },
  {
    name: 'Reminders',
    icon: Bell,
    description: 'Personal reminders delivered in channels or direct messages.',
    setup: ['Enable the plugin.', 'Use /remind to create reminders.', 'Use /reminders to list, edit, or delete reminders.']
  },
  {
    name: 'StarEmbedder',
    icon: Skull,
    description: 'Skullboard posting from reactions, dashboard rendering, blacklist controls, and manual post/update commands.',
    setup: [
      'Set the skullboard channel.',
      'Set threshold and emoji.',
      'Set STAR_EMBEDDER_RENDER_BASE_URL.',
      'Set STAR_EMBEDDER_RENDER_TOKEN when using a shared render secret.'
    ]
  },
  {
    name: 'Sticker Sentinel',
    icon: Sticker,
    description: 'External sticker monitoring, optional deletion, logging, and alert mentions.',
    setup: [
      'Enable the plugin.',
      'Set the log channel.',
      'Choose whether to delete external sticker messages.',
      'Set alert mentions only when staff should be pinged.'
    ]
  },
  {
    name: 'Owner and Sentry',
    icon: LockKeyhole,
    description: 'Owner eval tooling and optional Sentry error reporting.',
    setup: ['Keep OWNERS limited.', 'Set SENTRY_DSN for production reporting.', 'Use /eval only from owner accounts.']
  }
];

const commandDocs: CommandDoc[] = [
  {
    group: 'Setup',
    icon: LayoutDashboard,
    commands: [
      ['/help', 'Search commands and show command-specific help.'],
      ['/plugins', 'Show plugin availability in Discord.'],
      ['/config', 'Open the Components V2 guild setup panel.'],
      ['/settings', 'Direct setup for prefixes, support, topics, slowmode, and YouTube tracking.'],
      ['/audit-log', 'View recent dashboard and command-management changes.'],
      ['/command-blacklist', 'Block or unblock a user from a command.']
    ]
  },
  {
    group: 'Moderation',
    icon: ShieldCheck,
    commands: [
      ['/snipe', 'Post the most recent deleted message captured in the current channel.'],
      ['/topic', 'Post a random configured discussion topic.'],
      ['/topic-ai', 'Generate a topic with Gemini when GEMINI_API_KEY is configured.'],
      ['/automod-check', 'Check text against loaded automod rules.'],
      ['/virustotal', 'Look up URLs, domains, IPs, or files with VirusTotal.']
    ]
  },
  {
    group: 'Support',
    icon: LifeBuoy,
    commands: [
      ['/tag', 'Create, list, use, show, edit, delete, import, and export support tags.'],
      ['/resolve', 'Mark a support forum thread as resolved.'],
      ['/is_done', 'Ask whether a support thread is complete.'],
      ['/no_response', 'Send the waiting-for-response support message.'],
      ['/support clean-inactive-threads-db', 'Prune stale support thread tracking rows.']
    ]
  },
  {
    group: 'Plugins',
    icon: Plug,
    commands: [
      ['<prefix><staff-tag>', 'Run a Staff Tags command, for example !lvl5.'],
      ['/skullboard', 'Configure StarEmbedder, manage blacklists, force-post, update, and ping.'],
      ['Sticker Sentinel', 'Dashboard-only configuration for sticker monitoring.']
    ]
  },
  {
    group: 'Owner',
    icon: LockKeyhole,
    commands: [['/eval', 'Open the owner-only eval modal.']]
  }
];

export default async function DashboardDocsPage() {
  const session = await getDashboardSession();
  if (!session?.user?.id) redirect('/login?next=/guilds/docs');

  const config = getDashboardConfigStatus();

  return (
    <main className="mx-auto grid w-full max-w-[1440px] gap-6 px-4 py-5 sm:px-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:px-8 lg:py-8">
      <aside className="self-start rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,rgba(12,24,39,0.94),rgba(7,17,31,0.88))] p-4 shadow-[0_30px_100px_rgba(0,0,0,0.38)] lg:sticky lg:top-5">
        <Link
          className="inline-flex items-center gap-2 rounded-full border border-white/8 bg-white/4 px-3 py-2 text-sm font-bold text-slate-300 transition hover:border-orange-300/35 hover:text-orange-100"
          href="/guilds"
        >
          <ArrowLeft aria-hidden className="size-4" />
          Servers
        </Link>
        <div className="mt-4 rounded-[22px] border border-white/8 bg-white/4 p-4">
          <div className="grid size-11 place-items-center rounded-[16px] bg-orange-300 text-slate-950">
            <BookOpen aria-hidden className="size-5" />
          </div>
          <h1 className="mt-4 text-2xl font-black text-white">Docs</h1>
          <p className="mt-2 text-sm leading-6 text-slate-400">Straight setup, dashboard, plugin, and command reference.</p>
        </div>
        <nav aria-label="Docs sections" className="mt-4 grid gap-1">
          {navItems.map(([label, href]) => (
            <a
              key={href}
              className="rounded-2xl px-3 py-2.5 text-sm font-bold text-slate-300 transition hover:bg-white/5 hover:text-white"
              href={href}
            >
              {label}
            </a>
          ))}
        </nav>
      </aside>

      <section className="min-w-0">
        <header className="rounded-[30px] border border-white/10 bg-[linear-gradient(135deg,rgba(15,26,42,0.94),rgba(8,17,30,0.88))] px-5 py-5 shadow-[0_35px_90px_rgba(0,0,0,0.35)] sm:px-6 sm:py-6">
          <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
            <div className="flex items-start gap-4">
              <div className="grid size-14 shrink-0 place-items-center rounded-[20px] bg-[linear-gradient(135deg,var(--jasper-orange),var(--jasper-orange-strong))] text-slate-950 shadow-[0_16px_40px_rgba(243,165,69,0.35)]">
                <BookOpen aria-hidden className="size-6" />
              </div>
              <div className="max-w-3xl">
                <p className="text-[0.72rem] font-black uppercase tracking-[0.28em] text-orange-100/85">Dashboard docs</p>
                <h2 className="mt-2 text-3xl font-black text-white sm:text-4xl">Install and configure JasperV7</h2>
                <p className="mt-3 text-sm leading-7 text-slate-300">
                  Use this as the direct checklist for local setup, Discord application settings, plugin configuration, and
                  commands.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                className="inline-flex h-10 items-center gap-2 rounded-2xl bg-white/8 px-3 text-sm font-black text-white transition hover:bg-white/12"
                href="/guilds"
              >
                <LayoutDashboard aria-hidden className="size-4" />
                Open servers
              </Link>
              <LogoutButton />
            </div>
          </div>
        </header>

        <div className="mt-6 grid gap-6">
          <DocsSection id="install" icon={Rocket} title="Install">
            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(18rem,0.8fr)]">
              <CommandBlock title="Run from the JasperV7 root" code={installCommands} />
              <Checklist
                items={[
                  'Install packages with pnpm.',
                  'Apply database migrations before opening guild pages.',
                  'Run bot API and dashboard in separate terminals.',
                  'Run both typechecks before deployment.'
                ]}
              />
            </div>
          </DocsSection>

          <DocsSection id="discord-app" icon={Bot} title="Discord app panel">
            <div className="grid gap-4 lg:grid-cols-2">
              <PlainBlock
                title="General Information"
                text="Copy the Application ID. Use it as DISCORD_CLIENT_ID and when creating invite links."
              />
              <PlainBlock
                title="Bot tab"
                text="Copy the bot token into DISCORD_TOKEN. Enable Server Members Intent and Message Content Intent."
              />
              <PlainBlock
                title="OAuth2 redirects"
                text="Add the exact callback URL below. Replace localhost with your production origin when deployed."
              />
              <PlainBlock
                title="Invite scopes"
                text="Use bot and applications.commands. Grant message, thread, attachment, reaction, sticker, emoji, and channel permissions needed by enabled plugins."
              />
            </div>
            <div className="rounded-[22px] border border-sky-300/20 bg-sky-300/10 p-4">
              <div className="mb-2 flex items-center gap-2 text-sm font-black text-white">
                <LinkIcon aria-hidden className="size-4 text-sky-100" />
                OAuth redirect URI
              </div>
              <code className="block break-all rounded-2xl border border-white/10 bg-slate-950/70 px-3 py-2 text-sm text-sky-100">
                {config.redirectUri}
              </code>
            </div>
          </DocsSection>

          <DocsSection id="environment" icon={KeyRound} title="Environment">
            <div className="grid gap-4 xl:grid-cols-2">
              <CommandBlock title="src/.env" code={botEnv} />
              <CommandBlock title="apps/dashboard/.env.local" code={dashboardEnv} />
            </div>
            <CommandBlock title="Optional integrations" code={optionalEnv} />
          </DocsSection>

          <DocsSection id="dashboard" icon={LayoutDashboard} title="Dashboard setup">
            <Checklist
              items={[
                'Sign in with Discord.',
                'Choose a server Jasper can verify.',
                'Set the guild prefix and reusable role, channel, and user buckets.',
                'Enable plugins from each guild dashboard.',
                'Configure plugin permissions before granting staff access.'
              ]}
            />
          </DocsSection>

          <DocsSection id="plugins" icon={Plug} title="Plugins">
            <div className="grid gap-4 xl:grid-cols-2">
              {pluginDocs.map((plugin) => (
                <PluginBlock key={plugin.name} plugin={plugin} />
              ))}
            </div>
          </DocsSection>

          <DocsSection id="commands" icon={BookOpen} title="Commands">
            <div className="grid gap-4 xl:grid-cols-2">
              {commandDocs.map((group) => (
                <CommandGroupBlock key={group.group} group={group} />
              ))}
            </div>
          </DocsSection>

          <DocsSection id="operations" icon={Database} title="Operations">
            <div className="grid gap-4 xl:grid-cols-2">
              <CommandBlock title="Production" code={productionCommands} />
              <Checklist
                items={[
                  'GET /health checks process liveness.',
                  'GET /ready checks Discord, database, and plugin readiness.',
                  'GET /status returns environment, uptime, guild count, command count, and plugin state.',
                  'Logs write to logs/YYYY-MM-DD.log and retain up to 14 days.'
                ]}
              />
            </div>
          </DocsSection>
        </div>
      </section>
    </main>
  );
}

function DocsSection({ id, icon, title, children }: { id: string; icon: LucideIcon; title: string; children: ReactNode }) {
  const Icon = icon;
  return (
    <section
      id={id}
      className="scroll-mt-6 rounded-[30px] border border-white/10 bg-[linear-gradient(180deg,rgba(10,20,34,0.9),rgba(7,17,31,0.92))] p-5 shadow-[0_30px_80px_rgba(0,0,0,0.3)] sm:p-6"
    >
      <div className="mb-5 flex items-center gap-3">
        <div className="grid size-11 place-items-center rounded-[16px] bg-orange-300 text-slate-950">
          <Icon aria-hidden className="size-5" />
        </div>
        <h3 className="text-2xl font-black text-white">{title}</h3>
      </div>
      <div className="grid gap-4">{children}</div>
    </section>
  );
}

function CommandBlock({ title, code }: { title: string; code: string }) {
  return (
    <div className="rounded-[22px] border border-white/10 bg-slate-950/60 p-4">
      <div className="mb-3 flex items-center gap-2 text-sm font-black text-white">
        <Terminal aria-hidden className="size-4 text-emerald-200" />
        {title}
      </div>
      <pre className="overflow-x-auto whitespace-pre-wrap rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm leading-6 text-emerald-100">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function Checklist({ items }: { items: string[] }) {
  return (
    <ul className="grid gap-2 rounded-[22px] border border-white/10 bg-white/4 p-4">
      {items.map((item) => (
        <li key={item} className="flex gap-3 text-sm leading-6 text-slate-300">
          <span className="mt-2 size-2 shrink-0 rounded-full bg-orange-300" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function PlainBlock({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-[22px] border border-white/10 bg-white/4 p-4">
      <p className="font-black text-white">{title}</p>
      <p className="mt-2 text-sm leading-6 text-slate-400">{text}</p>
    </div>
  );
}

function PluginBlock({ plugin }: { plugin: PluginDoc }) {
  const Icon = plugin.icon;
  return (
    <article className="rounded-[22px] border border-white/10 bg-white/4 p-4">
      <div className="flex items-start gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-[14px] bg-orange-300/12 text-orange-100">
          <Icon aria-hidden className="size-5" />
        </div>
        <div>
          <h4 className="font-black text-white">{plugin.name}</h4>
          <p className="mt-1 text-sm leading-6 text-slate-400">{plugin.description}</p>
        </div>
      </div>
      <ul className="mt-4 grid gap-2">
        {plugin.setup.map((item) => (
          <li key={item} className="text-sm leading-6 text-slate-300">
            {item}
          </li>
        ))}
      </ul>
    </article>
  );
}

function CommandGroupBlock({ group }: { group: CommandDoc }) {
  const Icon = group.icon;
  return (
    <article className="rounded-[22px] border border-white/10 bg-white/4 p-4">
      <div className="mb-4 flex items-center gap-2 text-sm font-black text-white">
        <Icon aria-hidden className="size-4 text-orange-100" />
        {group.group}
      </div>
      <div className="grid gap-3">
        {group.commands.map(([name, description]) => (
          <div key={name} className="grid gap-1 rounded-2xl border border-white/8 bg-slate-950/45 px-3 py-3">
            <code className="text-sm font-black text-orange-100">{name}</code>
            <p className="text-sm leading-6 text-slate-400">{description}</p>
          </div>
        ))}
      </div>
    </article>
  );
}

interface PluginDoc {
  name: string;
  icon: LucideIcon;
  description: string;
  setup: string[];
}

interface CommandDoc {
  group: string;
  icon: LucideIcon;
  commands: [name: string, description: string][];
}
