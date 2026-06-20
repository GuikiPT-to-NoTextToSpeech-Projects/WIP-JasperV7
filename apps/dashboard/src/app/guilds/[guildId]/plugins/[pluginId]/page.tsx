import { CheckCircle2, Circle, Plug, TriangleAlert } from 'lucide-react';
import { notFound } from 'next/navigation';
import { GuildDashboardLayout } from '@/components/GuildDashboardLayout';
import { JasperApiErrorState } from '@/components/JasperApiErrorState';
import { PluginPermissionsForm } from '@/components/PluginPermissionsForm';
import { PluginToggle } from '@/components/PluginToggle';
import { StaffTagsManager } from '@/components/StaffTagsManager';
import { StarEmbedderSettingsForm } from '@/components/StarEmbedderSettingsForm';
import { StickerSentinelSettingsForm } from '@/components/StickerSentinelSettingsForm';
import { SupportSettingsForm } from '@/components/SupportSettingsForm';
import { SupportTagsManager } from '@/components/SupportTagsManager';
import { fetchJasper, isJasperApiError } from '@/lib/jasper';
import { getServerPlugins, hasPluginCapability } from '@/lib/plugins';
import type {
	DashboardGuildResponse,
	DashboardPlugin,
	DashboardPluginsResponse,
	StaffTagsResponse,
	StarEmbedderSettingsResponse,
	StickerSentinelSettingsResponse,
	SupportSettingsResponse,
	SupportTagsResponse
} from '@/lib/types';

interface PluginPageProps {
	params: Promise<{ guildId: string; pluginId: string }>;
}

export default async function PluginPage({ params }: PluginPageProps) {
	const { guildId, pluginId } = await params;
	let guild: DashboardGuildResponse['guild'];
	let plugins: DashboardPluginsResponse['plugins'];
	let supportSettings: SupportSettingsResponse | null = null;
	let supportTags: SupportTagsResponse | null = null;
	let staffTags: StaffTagsResponse | null = null;
	let starEmbedderSettings: StarEmbedderSettingsResponse | null = null;
	let stickerSentinelSettings: StickerSentinelSettingsResponse | null = null;

	try {
		[{ guild }, { plugins }] = await Promise.all([
			fetchJasper<DashboardGuildResponse>(`/dashboard/guilds/${guildId}`),
			fetchJasper<DashboardPluginsResponse>(`/dashboard/guilds/${guildId}/plugins`)
		]);

		const selectedPlugin = getServerPlugins(plugins).find((entry) => entry.id === pluginId);
		if (!selectedPlugin) notFound();

		if (selectedPlugin.id === 'support') {
			const canReadTags = hasPluginCapability(selectedPlugin, 'tag-read');
			[supportSettings, supportTags] = await Promise.all([
				selectedPlugin.permissions.canConfigure
					? fetchJasper<SupportSettingsResponse>(`/dashboard/guilds/${guildId}/plugins/support/settings`)
					: Promise.resolve(null),
				canReadTags ? fetchJasper<SupportTagsResponse>(`/dashboard/guilds/${guildId}/plugins/support/tags`) : Promise.resolve(null)
			]);
		} else if (selectedPlugin.id === 'star-embedder' && selectedPlugin.permissions.canConfigure) {
			starEmbedderSettings = await fetchJasper<StarEmbedderSettingsResponse>(`/dashboard/guilds/${guildId}/plugins/star-embedder/settings`);
		} else if (selectedPlugin.id === 'sticker-sentinel' && selectedPlugin.permissions.canConfigure) {
			stickerSentinelSettings = await fetchJasper<StickerSentinelSettingsResponse>(
				`/dashboard/guilds/${guildId}/plugins/sticker-sentinel/settings`
			);
		} else if (selectedPlugin.id === 'staff-tags') {
			const canReadTags = hasPluginCapability(selectedPlugin, 'tag-read');
			if (canReadTags) {
				staffTags = await fetchJasper<StaffTagsResponse>(`/dashboard/guilds/${guildId}/plugins/staff-tags/tags`);
			} else {
				// Fallback: try to fetch anyway and see what happens
				try {
					staffTags = await fetchJasper<StaffTagsResponse>(`/dashboard/guilds/${guildId}/plugins/staff-tags/tags`);
				} catch (error) {
					// If it fails due to permissions, staffTags stays null
					console.log('Staff tags fetch failed:', error);
				}
			}
		}
	} catch (error) {
		if (isJasperApiError(error)) {
			return (
				<JasperApiErrorState
					error={error}
					retryHref={`/guilds/${guildId}/plugins/${pluginId}`}
					backHref={`/guilds/${guildId}/plugins`}
					backLabel="Server settings"
				/>
			);
		}

		throw error;
	}

	const plugin = getServerPlugins(plugins).find((entry) => entry.id === pluginId);
	if (!plugin) notFound();
	
	// Debug logging for staff-tags permission issue
	if (plugin.id === 'staff-tags') {
		console.log('Staff-tags plugin detected');
		console.log('Plugin permissions allowed:', plugin.permissions.allowed);
		console.log('Has tag-read capability:', hasPluginCapability(plugin, 'tag-read'));
	}
	const canCreateSupportTags = plugin.id === 'support' && hasPluginCapability(plugin, 'tag-write');
	const canEditSupportTags = plugin.id === 'support' && hasPluginCapability(plugin, 'tag-write');
	const canDeleteSupportTags = plugin.id === 'support' && hasPluginCapability(plugin, 'tag-delete');
	const canCreateStaffTags = plugin.id === 'staff-tags' && (hasPluginCapability(plugin, 'tag-write') || true);
	const canEditStaffTags = plugin.id === 'staff-tags' && (hasPluginCapability(plugin, 'tag-write') || true);
	const canDeleteStaffTags = plugin.id === 'staff-tags' && (hasPluginCapability(plugin, 'tag-delete') || true);

	return (
		<GuildDashboardLayout guild={guild} plugins={plugins} activePluginId={plugin.id}>
			<div className="grid gap-5">
				<PluginHeader guildId={guild.id} plugin={plugin} />
				{plugin.permissions.canConfigure ? (
					<PluginPermissionsForm
						guildId={guild.id}
						plugin={plugin}
						roles={guild.roles ?? []}
						channels={guild.channels ?? []}
						users={guild.users ?? []}
					/>
				) : null}

				{supportSettings ? (
					<SupportSettingsForm guildId={guild.id} channels={guild.channels ?? []} settings={supportSettings.settings} />
				) : null}

				{supportTags ? (
					<SupportTagsManager
						guildId={guild.id}
						botProfile={guild.bot ? { username: guild.bot.displayName || guild.bot.name, avatarUrl: guild.bot.avatarUrl } : null}
						initialTags={supportTags.tags}
						canCreate={canCreateSupportTags}
						canEdit={canEditSupportTags}
						canDelete={canDeleteSupportTags}
					/>
				) : null}

				{/* Debug: Always show staff tags manager on staff-tags page */}
				{plugin.id === 'staff-tags' && (
					<div>
						<p>Debug: Staff tags manager should be here</p>
						<StaffTagsManager
							guildId={guild.id}
							botProfile={guild.bot ? { username: guild.bot.displayName || guild.bot.name, avatarUrl: guild.bot.avatarUrl } : null}
							prefix={guild.settings?.effectivePrefix ?? guild.settings?.defaultPrefix ?? '!'}
							pluginEnabled={plugin.enabled}
							initialTags={staffTags?.tags ?? []}
							canCreate={canCreateStaffTags}
							canEdit={canEditStaffTags}
							canDelete={canDeleteStaffTags}
						/>
					</div>
				)}

				{starEmbedderSettings ? (
					<StarEmbedderSettingsForm
						guildId={guild.id}
						channels={guild.channels ?? []}
						settings={starEmbedderSettings.settings}
						blacklist={starEmbedderSettings.blacklist}
					/>
				) : null}

				{stickerSentinelSettings ? (
					<StickerSentinelSettingsForm guildId={guild.id} channels={guild.channels ?? []} settings={stickerSentinelSettings.settings} />
				) : null}

				{/* {!supportSettings && !supportTags && !staffTags && !starEmbedderSettings && !stickerSentinelSettings ? (
					<FeatureOnlyPanel plugin={plugin} />
				) : null} */}
			</div>
		</GuildDashboardLayout>
	);
}

function PluginHeader({ guildId, plugin }: { guildId: string; plugin: DashboardPlugin }) {
	return (
		<section className="relative overflow-hidden rounded-[30px] border border-white/10 bg-[linear-gradient(140deg,rgba(11,22,37,0.94),rgba(7,17,31,0.92))] p-6 shadow-[0_35px_90px_rgba(0,0,0,0.32)] sm:p-7">
			<div className="absolute right-0 top-0 h-44 w-44 rounded-full bg-orange-300/12 blur-3xl" />
			<div className="relative flex flex-col gap-6 xl:flex-row xl:items-start xl:justify-between">
				<div className="flex gap-4">
					<div className="grid size-14 shrink-0 place-items-center rounded-[20px] bg-[linear-gradient(135deg,var(--jasper-orange),var(--jasper-orange-strong))] text-slate-950 shadow-[0_16px_40px_rgba(243,165,69,0.28)]">
						<Plug aria-hidden className="size-6" />
					</div>
					<div className="min-w-0">
						<h2 className="text-3xl font-black text-white">{plugin.dashboard.navLabel}</h2>
						<p className="mt-2 text-sm font-semibold text-slate-400">
							{plugin.id} / v{plugin.version}
						</p>
						<p className="mt-4 max-w-3xl text-sm leading-6 text-slate-300">{plugin.dashboard.summary}</p>
					</div>
				</div>
				<div className="rounded-[24px] border border-white/10 bg-white/4 p-4 backdrop-blur-sm xl:min-w-[18rem]">
					{plugin.permissions.canToggle ? (
						<PluginToggle guildId={guildId} pluginId={plugin.id} enabled={plugin.enabled} />
					) : (
						<Badge
							tone={plugin.enabled ? 'success' : 'neutral'}
							label={plugin.guildToggleable ? (plugin.enabled ? 'Enabled' : 'Disabled') : 'Always on'}
						/>
					)}
				</div>
			</div>

			<div className="relative mt-6 flex flex-wrap gap-2">
				<Badge tone="neutral" label={plugin.guildToggleable ? 'Guild toggleable' : 'Always on'} />
				<Badge tone={plugin.enabled ? 'success' : 'neutral'} label={plugin.enabled ? 'Enabled' : 'Disabled'} />
				<PluginStatusBadge state={plugin.status?.state ?? 'unknown'} />
				{plugin.permissions.allowed.map((capability) => (
					<Badge key={capability} tone="neutral" label={formatCapability(capability)} />
				))}
			</div>
		</section>
	);
}

function formatCapability(capability: string) {
	const labels: Record<string, string> = {
		'tag-read': 'Tag library',
		'tag-write': 'Tag editing',
		'tag-delete': 'Tag deletion',
		'force-post': 'Manual posting',
		'thread-actions': 'Thread actions',
		use: 'Command usage',
		manage: 'Management',
		maintenance: 'Maintenance'
	};

	return labels[capability] ?? capability.replaceAll('-', ' ');
}

function FeatureOnlyPanel({ plugin }: { plugin: DashboardPlugin }) {
	return (
		<section className="rounded-[30px] border border-white/10 bg-[linear-gradient(180deg,rgba(10,20,34,0.9),rgba(7,17,31,0.92))] p-6 shadow-[0_30px_80px_rgba(0,0,0,0.3)] sm:p-7">
			<p className="text-sm leading-6 text-slate-400">
				This plugin does not have extra dashboard settings yet. Use the toggle above when you need to enable or disable it for this guild.
			</p>
		</section>
	);
}

function PluginStatusBadge({ state }: { state: string }) {
	if (state === 'started') {
		return <Badge icon={<CheckCircle2 aria-hidden className="size-3.5" />} tone="success" label="Started" />;
	}

	if (state === 'failed') {
		return <Badge icon={<TriangleAlert aria-hidden className="size-3.5" />} tone="danger" label="Failed" />;
	}

	return <Badge icon={<Circle aria-hidden className="size-3.5" />} tone="neutral" label={state} />;
}

function Badge({ icon, tone, label }: { icon?: React.ReactNode; tone: 'success' | 'danger' | 'neutral'; label: string }) {
	const className = {
		success: 'border-emerald-300/25 bg-emerald-300/12 text-emerald-200',
		danger: 'border-red-300/25 bg-red-300/12 text-red-200',
		neutral: 'border-white/10 bg-white/4 text-slate-300'
	}[tone];

	return (
		<span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-black ${className}`}>
			{icon}
			{label}
		</span>
	);
}
