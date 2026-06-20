'use client';

import { ChevronDown, ChevronsDownUp, ChevronsUpDown, Loader2, RotateCcw, Save, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ChannelBucketPicker, RoleBucketPicker, UserBucketPicker } from '@/components/GuildAccessPickers';
import type {
	DashboardChannel,
	DashboardPlugin,
	DashboardPluginPermissionGroup,
	DashboardPluginPermissionGroupUpdate,
	DashboardRole,
	DashboardUser
} from '@/lib/types';

interface PluginPermissionsFormProps {
	guildId: string;
	plugin: DashboardPlugin;
	roles: DashboardRole[];
	channels: DashboardChannel[];
	users: DashboardUser[];
}

type SaveState = { tone: 'success' | 'error'; message: string } | null;

export function PluginPermissionsForm({ guildId, plugin, roles, channels, users }: PluginPermissionsFormProps) {
	const [groups, setGroups] = useState(() => plugin.dashboard.permissionGroups);
	const [knownUsers, setKnownUsers] = useState(users);
	const [dirtyKeys, setDirtyKeys] = useState<Set<string>>(() => new Set());
	const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => new Set());
	const [saving, setSaving] = useState(false);
	const [saveState, setSaveState] = useState<SaveState>(null);
	const dirtyCount = dirtyKeys.size;
	const canConfigure = plugin.permissions.canConfigure;
	const allExpanded = expandedKeys.size === groups.length;

	const dirtyGroups = useMemo(() => groups.filter((group) => dirtyKeys.has(group.key)), [dirtyKeys, groups]);

	function updateGroup(key: string, updates: Partial<DashboardPluginPermissionGroup>) {
		setGroups((current) => current.map((group) => (group.key === key ? { ...group, ...updates, configured: true } : group)));
		setDirtyKeys((current) => new Set(current).add(key));
		setSaveState(null);
	}

	function addResolvedUsers(resolvedUsers: DashboardUser[]) {
		setKnownUsers((current) => {
			const byId = new Map(current.map((user) => [user.id, user]));
			for (const user of resolvedUsers) byId.set(user.id, user);
			return [...byId.values()];
		});
	}

	function resetChanges() {
		setGroups(plugin.dashboard.permissionGroups);
		setDirtyKeys(new Set());
		setSaveState(null);
	}

	function toggleGroup(key: string) {
		setExpandedKeys((current) => {
			const next = new Set(current);
			if (next.has(key)) next.delete(key);
			else next.add(key);
			return next;
		});
	}

	function toggleAllGroups() {
		setExpandedKeys(allExpanded ? new Set() : new Set(groups.map((group) => group.key)));
	}

	async function saveChanges() {
		if (dirtyGroups.length === 0) return;

		setSaving(true);
		setSaveState(null);
		const permissionGroups = Object.fromEntries(dirtyGroups.map((group) => [group.key, toPermissionUpdate(group)]));

		const response = await fetch(`/api/jasper/dashboard/guilds/${guildId}/plugins/${plugin.id}`, {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ permissionGroups })
		});

		const payload = (await response.json().catch(() => null)) as { plugin?: DashboardPlugin; error?: string } | null;
		setSaving(false);

		if (!response.ok || !payload?.plugin) {
			setSaveState({ tone: 'error', message: payload?.error ?? 'Unable to save plugin permissions.' });
			return;
		}

		setGroups(payload.plugin.dashboard.permissionGroups);
		setDirtyKeys(new Set());
		setSaveState({ tone: 'success', message: 'Plugin permissions saved.' });
	}

	if (groups.length === 0) return null;

	return (
		<section className="rounded-[30px] border border-white/10 bg-[linear-gradient(180deg,rgba(10,20,34,0.9),rgba(7,17,31,0.92))] p-5 shadow-[0_30px_80px_rgba(0,0,0,0.3)] sm:p-7">
			<div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
				<div className="flex min-w-0 gap-3">
					<div className="grid size-11 shrink-0 place-items-center rounded-2xl border border-orange-300/20 bg-orange-300/10 text-orange-100">
						<ShieldCheck aria-hidden className="size-5" />
					</div>
					<div className="min-w-0">
						<h3 className="text-xl font-black text-white">Permissions</h3>
						<p className="mt-1 max-w-3xl text-sm leading-6 text-slate-400">
							Configure who can use this plugin's commands and where those actions are allowed.
						</p>
					</div>
				</div>

				<div className="flex flex-wrap items-center gap-2">
					<button
						className="inline-flex h-10 items-center gap-2 rounded-2xl border border-white/10 bg-white/4 px-4 text-sm font-black text-slate-200 transition hover:border-white/16 hover:bg-white/8"
						type="button"
						onClick={toggleAllGroups}
					>
						{allExpanded ? <ChevronsDownUp aria-hidden className="size-4" /> : <ChevronsUpDown aria-hidden className="size-4" />}
						{allExpanded ? 'Collapse all' : 'Expand all'}
					</button>
					<button
						className="inline-flex h-10 items-center gap-2 rounded-2xl border border-white/10 bg-white/4 px-4 text-sm font-black text-slate-200 transition hover:border-white/16 hover:bg-white/8 disabled:cursor-not-allowed disabled:opacity-50"
						type="button"
						disabled={dirtyCount === 0 || saving}
						onClick={resetChanges}
					>
						<RotateCcw aria-hidden className="size-4" />
						Reset
					</button>
					<button
						className="inline-flex h-10 items-center gap-2 rounded-2xl border border-orange-300/25 bg-orange-300/12 px-4 text-sm font-black text-orange-100 transition hover:border-orange-300/45 hover:bg-orange-300/18 disabled:cursor-not-allowed disabled:opacity-50"
						type="button"
						disabled={!canConfigure || dirtyCount === 0 || saving}
						onClick={() => void saveChanges()}
					>
						{saving ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Save aria-hidden className="size-4" />}
						Save
					</button>
				</div>
			</div>

			<div className="mt-4 flex flex-wrap items-center gap-2">
				<StatusPill label={`${groups.length} groups`} />
				{dirtyCount > 0 ? <StatusPill tone="warning" label={`${dirtyCount} unsaved`} /> : <StatusPill label="No unsaved changes" />}
				{canConfigure ? null : <StatusPill tone="danger" label="Read only" />}
			</div>

			{saveState ? (
				<p className={saveState.tone === 'error' ? 'mt-4 text-sm font-semibold text-red-200' : 'mt-4 text-sm font-semibold text-emerald-200'}>
					{saveState.message}
				</p>
			) : null}

			<div className="mt-6 grid gap-4">
				{groups.map((group) => (
					<PermissionGroupEditor
						key={group.key}
						guildId={guildId}
						group={group}
						roles={roles}
						channels={channels}
						users={knownUsers}
						disabled={!canConfigure}
						dirty={dirtyKeys.has(group.key)}
						expanded={expandedKeys.has(group.key)}
						onToggle={() => toggleGroup(group.key)}
						onChange={(updates) => updateGroup(group.key, updates)}
						onUsersResolved={addResolvedUsers}
					/>
				))}
			</div>
		</section>
	);
}

function PermissionGroupEditor({
	guildId,
	group,
	roles,
	channels,
	users,
	disabled,
	dirty,
	expanded,
	onToggle,
	onChange,
	onUsersResolved
}: {
	guildId: string;
	group: DashboardPluginPermissionGroup;
	roles: DashboardRole[];
	channels: DashboardChannel[];
	users: DashboardUser[];
	disabled: boolean;
	dirty: boolean;
	expanded: boolean;
	onToggle: () => void;
	onChange: (updates: Partial<DashboardPluginPermissionGroup>) => void;
	onUsersResolved: (users: DashboardUser[]) => void;
}) {
	return (
		<div className="rounded-[24px] border border-white/8 bg-slate-950/35 p-4 sm:p-5">
			<div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
				<div className="min-w-0 flex-1">
					<div className="flex min-w-0 flex-wrap items-center gap-2">
						<button
							aria-expanded={expanded}
							className="inline-flex min-w-0 items-center gap-2 text-left text-base font-black text-white transition hover:text-orange-100"
							type="button"
							onClick={onToggle}
						>
							<ChevronDown aria-hidden className={`size-4 shrink-0 transition ${expanded ? 'rotate-0' : '-rotate-90'}`} />
							<span className="truncate">{group.label}</span>
						</button>
						{group.configured ? <StatusPill tone="success" label="Configured" /> : <StatusPill label="Default" />}
						{dirty ? <StatusPill tone="warning" label="Unsaved" /> : null}
					</div>
					{group.description ? <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">{group.description}</p> : null}
					<PermissionSummary group={group} />
				</div>

				{group.commandNames.length > 0 ? (
					<div className="flex max-w-2xl flex-wrap gap-1.5 xl:justify-end">
						{group.commandNames.map((command) => (
							<span
								key={command}
								className="rounded-full border border-white/8 bg-white/4 px-2.5 py-1 text-xs font-bold text-slate-300"
							>
								{command}
							</span>
						))}
					</div>
				) : null}
			</div>

			{expanded ? (
				<fieldset disabled={disabled} className="mt-5 grid gap-4 disabled:opacity-60">
					{group.scope.roles ? (
						<RoleBucketPicker label="Roles" roles={roles} selected={group.roles} onChange={(roles) => onChange({ roles })} />
					) : null}
					{group.scope.users ? (
						<UserBucketPicker
							label="Users"
							guildId={guildId}
							knownUsers={users}
							selected={group.users}
							onChange={(users) => onChange({ users })}
							onUsersResolved={onUsersResolved}
						/>
					) : null}
					{group.scope.channels ? (
						<ChannelBucketPicker
							label="Channels and forums"
							channels={channels}
							selected={group.channels}
							onChange={(channels) => onChange({ channels })}
						/>
					) : null}

					<div className="grid gap-3 md:grid-cols-2">
						{group.scope.manageGuild ? (
							<PermissionToggle
								label="Manage Server access"
								checked={group.allowManageGuild}
								onChange={(allowManageGuild) => onChange({ allowManageGuild })}
							/>
						) : null}
						{group.scope.unconfiguredChannels ? (
							<PermissionToggle
								label="Unconfigured channels"
								checked={group.allowUnconfiguredChannels}
								onChange={(allowUnconfiguredChannels) => onChange({ allowUnconfiguredChannels })}
							/>
						) : null}
					</div>
				</fieldset>
			) : null}
		</div>
	);
}

function PermissionSummary({ group }: { group: DashboardPluginPermissionGroup }) {
	const summary = buildPermissionSummary(group);
	return (
		<div className="mt-3 flex flex-wrap gap-2">
			{summary.map((item) => (
				<StatusPill key={item.label} tone={item.tone} label={item.label} />
			))}
		</div>
	);
}

function buildPermissionSummary(
	group: DashboardPluginPermissionGroup
): Array<{ label: string; tone?: 'neutral' | 'success' | 'warning' | 'danger' }> {
	const summary: Array<{ label: string; tone?: 'neutral' | 'success' | 'warning' | 'danger' }> = [];
	const actorLabels = [
		group.allowManageGuild ? 'Manage Server' : null,
		group.roles.length > 0 ? formatCount(group.roles.length, 'role') : null,
		group.users.length > 0 ? formatCount(group.users.length, 'user') : null
	].filter((label): label is string => Boolean(label));

	summary.push(actorLabels.length > 0 ? { label: actorLabels.join(' + '), tone: 'success' } : { label: 'No actor grant', tone: 'danger' });

	if (group.scope.channels) {
		if (group.channels.length > 0) summary.push({ label: formatCount(group.channels.length, 'channel') });
		else summary.push({ label: 'All channels' });
		if (group.allowUnconfiguredChannels) summary.push({ label: 'Unconfigured channels', tone: 'warning' });
	}

	if (group.commandNames.length > 0) summary.push({ label: formatCount(group.commandNames.length, 'command') });
	return summary;
}

function formatCount(count: number, label: string) {
	return `${count.toLocaleString('en-US')} ${label}${count === 1 ? '' : 's'}`;
}

function PermissionToggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
	return (
		<label className="flex min-h-14 items-center justify-between gap-4 rounded-[20px] border border-white/8 bg-slate-950/45 px-4 py-3">
			<span className="text-sm font-black text-slate-100">{label}</span>
			<input className="sr-only" type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
			<span
				className={`relative h-7 w-12 shrink-0 rounded-full border transition ${checked ? 'border-orange-300/40 bg-orange-300/30' : 'border-white/10 bg-white/8'}`}
			>
				<span
					className={`absolute left-1 top-1 size-5 rounded-full transition ${checked ? 'translate-x-5 bg-orange-100' : 'bg-slate-300'}`}
				/>
			</span>
		</label>
	);
}

function StatusPill({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'success' | 'warning' | 'danger' }) {
	const className = {
		neutral: 'border-white/10 bg-white/4 text-slate-300',
		success: 'border-emerald-300/25 bg-emerald-300/12 text-emerald-200',
		warning: 'border-orange-300/25 bg-orange-300/12 text-orange-100',
		danger: 'border-red-300/25 bg-red-300/12 text-red-200'
	}[tone];

	return <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-black ${className}`}>{label}</span>;
}

function toPermissionUpdate(group: DashboardPluginPermissionGroup): DashboardPluginPermissionGroupUpdate {
	return {
		roles: group.roles,
		users: group.users,
		channels: group.channels,
		allowManageGuild: group.allowManageGuild,
		allowUnconfiguredChannels: group.allowUnconfiguredChannels
	};
}
