import { ArrowLeft, BookOpen, CheckCircle2, Circle, Plug, Settings2, SlidersHorizontal } from 'lucide-react';
import type { ReactNode } from 'react';
import { getServerPlugins } from '@/lib/plugins';
import type { DashboardGuild, DashboardPlugin } from '@/lib/types';

interface GuildDashboardLayoutProps {
	guild: DashboardGuild;
	plugins: DashboardPlugin[];
	activePluginId?: string;
	children: ReactNode;
}

export function GuildDashboardLayout({ guild, plugins, activePluginId, children }: GuildDashboardLayoutProps) {
	const serverPlugins = getServerPlugins(plugins);
	const activePlugin = serverPlugins.find((plugin) => plugin.id === activePluginId);
	const enabledPlugins = serverPlugins.filter((plugin) => plugin.enabled).length;
	const headerEyebrow = activePlugin ? 'Plugin controls' : guild.permissions.canManageDashboard ? 'Manage server' : 'Limited access';
	const headerTitle = activePlugin?.dashboard.navLabel ?? (guild.permissions.canManageDashboard ? 'General settings' : 'Available tools');

	return (
		<main className="relative mx-auto grid w-full max-w-[1440px] gap-6 px-4 py-5 sm:px-6 lg:grid-cols-[19rem_minmax(0,1fr)] lg:px-8 lg:py-8">
			<div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[28rem] bg-[radial-gradient(circle_at_top,rgba(243,165,69,0.18),transparent_42%),radial-gradient(circle_at_30%_20%,rgba(71,127,255,0.12),transparent_24%)]" />

			<aside className="self-start overflow-hidden rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,rgba(12,24,39,0.94),rgba(7,17,31,0.88))] p-4 shadow-[0_30px_100px_rgba(0,0,0,0.38)] backdrop-blur-xl lg:sticky lg:top-5">
				<div className="absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent" />
				<a
					className="inline-flex items-center gap-2 rounded-full border border-white/8 bg-white/4 px-3 py-2 text-sm font-bold text-slate-300 transition hover:border-orange-300/35 hover:text-orange-100"
					href="/guilds"
				>
					<ArrowLeft aria-hidden className="size-4" />
					Servers
				</a>
				<a
					className="ml-2 inline-flex items-center gap-2 rounded-full border border-white/8 bg-white/4 px-3 py-2 text-sm font-bold text-slate-300 transition hover:border-orange-300/35 hover:text-orange-100"
					href="/guilds/docs"
				>
					<BookOpen aria-hidden className="size-4" />
					Docs
				</a>

				<div className="mt-4 rounded-[22px] border border-white/8 bg-[linear-gradient(180deg,rgba(255,255,255,0.04),rgba(255,255,255,0.01))] p-4">
					<div className="mb-3 flex justify-end">
						<span className="rounded-full bg-emerald-400/12 px-2.5 py-1 text-[0.7rem] font-bold text-emerald-200">
							{enabledPlugins}/{serverPlugins.length} active
						</span>
					</div>
					<div className="flex items-center gap-3">
						<GuildAvatar guild={guild} sizeClassName="size-12" />
						<div className="min-w-0">
							<p className="truncate text-base font-black text-white">{guild.name}</p>
							<p className="text-sm font-semibold text-slate-400">{guild.memberCount.toLocaleString('en-US')} members</p>
						</div>
					</div>
				</div>

				<nav aria-label="Guild dashboard" className="mt-4 flex flex-col gap-1">
					{guild.permissions.canManageDashboard ? (
						<>
							<p className="px-3 pb-2 pt-2 text-[0.68rem] font-black uppercase tracking-[0.22em] text-slate-500">Configuration</p>
							<SidebarLink
								href={`/guilds/${guild.id}/plugins`}
								active={!activePluginId}
								icon={<SlidersHorizontal aria-hidden className="size-4" />}
							>
								General settings
							</SidebarLink>
						</>
					) : null}

					<p className="px-3 pb-2 pt-5 text-[0.68rem] font-black uppercase tracking-[0.22em] text-slate-500">Plugins</p>
					{serverPlugins.map((plugin) => (
						<SidebarLink
							key={plugin.id}
							href={`/guilds/${guild.id}/plugins/${plugin.id}`}
							active={activePluginId === plugin.id}
							icon={<PluginStateIcon plugin={plugin} />}
						>
							<span className="min-w-0 flex-1 truncate">{plugin.dashboard.navLabel}</span>
							<TogglePill enabled={plugin.enabled} />
						</SidebarLink>
					))}
				</nav>
			</aside>

			<section className="min-w-0">
				<header className="relative mb-6 overflow-hidden rounded-[30px] border border-white/10 bg-[linear-gradient(135deg,rgba(15,26,42,0.94),rgba(8,17,30,0.88))] px-5 py-5 shadow-[0_35px_90px_rgba(0,0,0,0.35)] sm:px-6 sm:py-6">
					<div className="absolute inset-y-0 right-0 hidden w-[34rem] bg-[radial-gradient(circle_at_center,rgba(243,165,69,0.16),transparent_58%)] lg:block" />
					<div className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent" />
					<div className="relative flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
						<div className="flex items-start gap-4">
							<div className="grid size-14 shrink-0 place-items-center rounded-[20px] bg-[linear-gradient(135deg,var(--jasper-orange),var(--jasper-orange-strong))] text-slate-950 shadow-[0_16px_40px_rgba(243,165,69,0.35)]">
								{activePlugin ? <Plug aria-hidden className="size-6" /> : <Settings2 aria-hidden className="size-6" />}
							</div>
							<div className="max-w-3xl">
								<p className="text-[0.72rem] font-black uppercase tracking-[0.28em] text-orange-100/85">{headerEyebrow}</p>
								<h1 className="mt-2 text-3xl font-black text-white sm:text-4xl">{headerTitle}</h1>
							</div>
						</div>
						<div className="xl:min-w-[20rem]">
							<div className="grid gap-2 sm:grid-cols-2 xl:min-w-[20rem]">
								<HeaderMetric label="Enabled plugins" value={`${enabledPlugins}/${serverPlugins.length}`} />
								<HeaderMetric label="Members" value={guild.memberCount.toLocaleString('en-US')} />
							</div>
						</div>
					</div>
				</header>

				{children}
			</section>
		</main>
	);
}

export function GuildAvatar({ guild, sizeClassName = 'size-14' }: { guild: DashboardGuild; sizeClassName?: string }) {
	return guild.iconUrl ? (
		<img
			className={`${sizeClassName} shrink-0 rounded-[18px] border border-white/10 object-cover shadow-lg shadow-black/20`}
			src={guild.iconUrl}
			alt=""
		/>
	) : (
		<div
			className={`${sizeClassName} grid shrink-0 place-items-center rounded-[18px] border border-orange-300/30 bg-[linear-gradient(135deg,var(--jasper-orange),var(--jasper-orange-strong))] text-xl font-black text-slate-950 shadow-[0_16px_30px_rgba(243,165,69,0.22)]`}
		>
			{guild.name.slice(0, 1).toUpperCase()}
		</div>
	);
}

function SidebarLink({ href, active, icon, children }: { href: string; active: boolean; icon: ReactNode; children: ReactNode }) {
	return (
		<a
			className={[
				'flex min-h-12 items-center gap-3 rounded-2xl border px-3 py-2.5 text-sm font-bold transition',
				active
					? 'border-orange-300/20 bg-[linear-gradient(135deg,rgba(243,165,69,0.98),rgba(255,191,106,0.94))] text-slate-950 shadow-[0_18px_36px_rgba(243,165,69,0.24)]'
					: 'border-transparent text-slate-300 hover:border-white/8 hover:bg-white/4 hover:text-white'
			].join(' ')}
			href={href}
		>
			{icon}
			{children}
		</a>
	);
}

function PluginStateIcon({ plugin }: { plugin: DashboardPlugin }) {
	if (plugin.enabled) return <CheckCircle2 aria-hidden className="size-4 text-emerald-300" />;
	return <Circle aria-hidden className="size-4 text-slate-500" />;
}

function TogglePill({ enabled }: { enabled: boolean }) {
	return (
		<span className={enabled ? 'relative h-4 w-8 rounded-full bg-slate-950/30' : 'relative h-4 w-8 rounded-full bg-slate-700/80'}>
			<span
				className={
					enabled
						? 'absolute right-0.5 top-0.5 size-3 rounded-full bg-slate-950 shadow-[0_0_0_3px_rgba(255,255,255,0.1)]'
						: 'absolute left-0.5 top-0.5 size-3 rounded-full bg-slate-300'
				}
			/>
		</span>
	);
}

function HeaderMetric({ label, value }: { label: string; value: string }) {
	return (
		<div className="rounded-2xl border border-white/8 bg-white/4 px-3 py-3 backdrop-blur-sm">
			<p className="text-[0.64rem] font-black uppercase tracking-[0.22em] text-slate-500">{label}</p>
			<p className="mt-1 text-sm font-bold text-white">{value}</p>
		</div>
	);
}
