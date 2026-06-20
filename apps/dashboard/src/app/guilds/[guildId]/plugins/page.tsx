import { ArrowRight, Plug } from 'lucide-react';
import { GuildDashboardLayout } from '@/components/GuildDashboardLayout';
import { GuildSettingsForm } from '@/components/GuildSettingsForm';
import { JasperApiErrorState } from '@/components/JasperApiErrorState';
import { fetchJasper, isJasperApiError } from '@/lib/jasper';
import { getServerPlugins } from '@/lib/plugins';
import type { DashboardGuildResponse, DashboardPlugin, DashboardPluginsResponse } from '@/lib/types';

interface PluginsPageProps {
	params: Promise<{ guildId: string }>;
}

export default async function PluginsPage({ params }: PluginsPageProps) {
	const { guildId } = await params;
	let guild: DashboardGuildResponse['guild'];
	let plugins: DashboardPluginsResponse['plugins'];
	try {
		[{ guild }, { plugins }] = await Promise.all([
			fetchJasper<DashboardGuildResponse>(`/dashboard/guilds/${guildId}`),
			fetchJasper<DashboardPluginsResponse>(`/dashboard/guilds/${guildId}/plugins`)
		]);
	} catch (error) {
		if (isJasperApiError(error)) {
			return <JasperApiErrorState error={error} retryHref={`/guilds/${guildId}/plugins`} backHref="/guilds" backLabel="Servers" />;
		}

		throw error;
	}

	if (!guild.permissions.canManageDashboard) {
		return (
			<GuildDashboardLayout guild={guild} plugins={plugins}>
				<LimitedAccessOverview guildId={guild.id} plugins={getServerPlugins(plugins)} />
			</GuildDashboardLayout>
		);
	}

	return (
		<GuildDashboardLayout guild={guild} plugins={plugins}>
			<GuildSettingsForm guild={guild} />
		</GuildDashboardLayout>
	);
}

function LimitedAccessOverview({ guildId, plugins }: { guildId: string; plugins: DashboardPlugin[] }) {
	return (
		<section className="rounded-[30px] border border-white/10 bg-[linear-gradient(180deg,rgba(10,20,34,0.9),rgba(7,17,31,0.92))] p-6 shadow-[0_30px_80px_rgba(0,0,0,0.3)] sm:p-7">
			<div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
				<div>
					<p className="text-[0.68rem] font-black uppercase tracking-[0.22em] text-orange-100/80">Plugin access</p>
					<h2 className="mt-2 text-2xl font-black text-white">Things you can manage</h2>
				</div>
				<span className="inline-flex w-fit rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-black text-slate-300">
					{plugins.length.toLocaleString('en-US')} visible plugin(s)
				</span>
			</div>

			<div className="mt-6 grid gap-3 lg:grid-cols-2">
				{plugins.map((plugin) => (
					<a
						key={plugin.id}
						className="group grid gap-4 rounded-[24px] border border-white/8 bg-white/4 p-4 transition hover:border-orange-300/28 hover:bg-white/7 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
						href={`/guilds/${guildId}/plugins/${plugin.id}`}
					>
						<div className="min-w-0">
							<div className="flex items-center gap-3">
								<div className="grid size-10 shrink-0 place-items-center rounded-2xl bg-orange-300/12 text-orange-100">
									<Plug aria-hidden className="size-4" />
								</div>
								<div className="min-w-0">
									<h3 className="truncate text-base font-black text-white">{plugin.dashboard.navLabel}</h3>
									<p className="mt-1 line-clamp-2 text-sm font-semibold leading-6 text-slate-400">{plugin.dashboard.summary}</p>
								</div>
							</div>
							<div className="mt-4 flex flex-wrap gap-2">
								{plugin.permissions.allowed.length > 0 ? (
									plugin.permissions.allowed.map((capability) => <CapabilityPill key={capability} capability={capability} />)
								) : (
									<CapabilityPill capability={plugin.permissions.canConfigure ? 'configure' : 'read'} />
								)}
							</div>
						</div>
						<ArrowRight aria-hidden className="size-5 text-orange-200 transition group-hover:translate-x-1" />
					</a>
				))}
			</div>
		</section>
	);
}

function CapabilityPill({ capability }: { capability: string }) {
	return (
		<span className="rounded-full border border-white/10 bg-slate-950/45 px-2.5 py-1 text-[0.68rem] font-black uppercase tracking-[0.14em] text-slate-300">
			{formatCapability(capability)}
		</span>
	);
}

function formatCapability(capability: string) {
	const labels: Record<string, string> = {
		'tag-read': 'Tag library',
		'tag-write': 'Tag editing',
		'tag-delete': 'Tag deletion',
		use: 'Command usage',
		'thread-actions': 'Thread actions',
		maintenance: 'Maintenance',
		configure: 'Configure',
		read: 'Read'
	};

	return labels[capability] ?? capability.replaceAll('-', ' ');
}
