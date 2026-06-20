'use client';

import { ChevronDown, ChevronUp, Loader2, Plus, Search, UserRoundCog, X } from 'lucide-react';
import { useMemo, useState, type CSSProperties } from 'react';
import type { DashboardChannel, DashboardResolveUsersResponse, DashboardRole, DashboardUser } from '@/lib/types';

interface RoleBucketPickerProps {
	label: string;
	roles: DashboardRole[];
	selected: string[];
	onChange: (value: string[]) => void;
}

interface ChannelBucketPickerProps {
	label: string;
	channels: DashboardChannel[];
	selected: string[];
	onChange: (value: string[]) => void;
}

interface UserBucketPickerProps {
	label: string;
	guildId: string;
	knownUsers: DashboardUser[];
	selected: string[];
	onChange: (value: string[]) => void;
	onUsersResolved: (users: DashboardUser[]) => void;
}

interface ChannelTreeCategoryRow {
	kind: 'category';
	key: string;
	category: DashboardChannel;
}

interface ChannelTreeChannelRow {
	kind: 'channel';
	key: string;
	channel: DashboardChannel;
	depth: number;
	categoryLabel?: string;
}

type ChannelTreeRow = ChannelTreeCategoryRow | ChannelTreeChannelRow;

const DEFAULT_ROLE_COLOR = '#64748b';
const GUILD_CATEGORY_TYPE = 4;

export function RoleBucketPicker({ label, roles, selected, onChange }: RoleBucketPickerProps) {
	const [query, setQuery] = useState('');
	const [open, setOpen] = useState(false);
	const normalizedQuery = normalizeQuery(query);
	const selectedRoleIds = useMemo(() => new Set(selected), [selected]);
	const selectedRoles = useMemo(() => selected.map((id) => roles.find((role) => role.id === id) ?? createUnknownRole(id)), [roles, selected]);
	const filteredRoles = useMemo(
		() => roles.filter((role) => !selectedRoleIds.has(role.id) && (!normalizedQuery || matchesRoleQuery(role, normalizedQuery))),
		[normalizedQuery, roles, selectedRoleIds]
	);

	return (
		<div className="self-start rounded-[22px] border border-white/8 bg-slate-950/45 p-4 shadow-[0_16px_40px_rgba(0,0,0,0.14)]">
			<div className="flex items-center justify-between gap-3">
				<p className="text-sm font-black text-white">{label}</p>
				<span className="rounded-full border border-white/8 bg-slate-950 px-2.5 py-1 text-xs font-black text-slate-300">
					{selected.length}
				</span>
			</div>

			<div className="mt-3 flex min-h-10 flex-wrap gap-2">
				{selectedRoles.length > 0 ? (
					selectedRoles.map((role) => (
						<button
							key={role.id}
							className="inline-flex max-w-full items-center gap-2 rounded-full border border-white/8 bg-white/4 px-3 py-1.5 text-xs font-bold text-slate-100 transition hover:border-orange-300/60 hover:bg-orange-300/10"
							type="button"
							onClick={() => onChange(selected.filter((id) => id !== role.id))}
						>
							<RoleIdentity role={role} compact />
							<span className="truncate" style={getRoleNameStyle(role)}>
								{role.name}
							</span>
							<X aria-hidden className="size-3" />
						</button>
					))
				) : (
					<span className="text-sm font-semibold text-slate-600">None selected</span>
				)}
			</div>

			<div className="mt-4 flex flex-wrap items-center gap-2.5">
				<button
					className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-2xl border border-white/8 bg-white/4 px-3 text-[0.72rem] font-bold text-slate-200 transition hover:border-orange-300/35 hover:bg-orange-300/10 hover:text-orange-100"
					type="button"
					onClick={() => setOpen((current) => !current)}
				>
					{open ? 'Hide list' : 'Browse roles'}
					{open ? <ChevronUp aria-hidden className="size-3.5" /> : <ChevronDown aria-hidden className="size-3.5" />}
				</button>
				<span className="text-[0.68rem] font-semibold text-slate-500">{filteredRoles.length} available</span>
			</div>

			{open ? (
				<div className="mt-4 grid gap-3">
					<SearchField label={`${label} search`} placeholder="Search roles by name or ID" value={query} onChange={setQuery} />
					<div className="max-h-72 overflow-y-auto rounded-2xl border border-white/8 bg-slate-950/55">
						{filteredRoles.length > 0 ? (
							filteredRoles.map((role) => (
								<button
									key={role.id}
									className="flex w-full items-center gap-3 border-b border-white/6 px-3 py-3 text-left transition hover:bg-white/4 last:border-b-0"
									type="button"
									onClick={() => onChange([...selected, role.id])}
								>
									<RoleIdentity role={role} />
									<div className="min-w-0 flex-1">
										<p className="truncate text-sm font-bold text-slate-100" style={getRoleNameStyle(role)}>
											{role.name}
										</p>
										<p className="truncate text-[0.72rem] font-medium text-slate-500">
											{role.id} · #{role.position}
										</p>
									</div>
									<span className="rounded-full border border-white/8 bg-white/4 px-2.5 py-1 text-[0.68rem] font-black uppercase tracking-[0.16em] text-slate-300">
										Add
									</span>
								</button>
							))
						) : (
							<EmptyPickerState message="No roles match that search." />
						)}
					</div>
				</div>
			) : null}
		</div>
	);
}

export function ChannelBucketPicker({ label, channels, selected, onChange }: ChannelBucketPickerProps) {
	const [query, setQuery] = useState('');
	const [open, setOpen] = useState(false);
	const normalizedQuery = normalizeQuery(query);
	const selectedChannelIds = useMemo(() => new Set(selected), [selected]);
	const categoryLookup = useMemo(() => new Map(channels.filter(isCategoryChannel).map((channel) => [channel.id, channel])), [channels]);
	const availableChannels = useMemo(
		() => channels.filter((channel) => channel.selectable && !selectedChannelIds.has(channel.id)),
		[channels, selectedChannelIds]
	);
	const selectedChannels = useMemo(
		() => selected.map((id) => channels.find((channel) => channel.id === id) ?? createUnknownChannel(id)),
		[channels, selected]
	);
	const treeRows = useMemo(
		() => buildChannelTreeRows(channels.filter((channel) => !selectedChannelIds.has(channel.id))),
		[channels, selectedChannelIds]
	);
	const filteredChannels = useMemo(
		() => availableChannels.filter((channel) => !normalizedQuery || matchesChannelQuery(channel, normalizedQuery)),
		[availableChannels, normalizedQuery]
	);

	return (
		<div className="self-start rounded-[22px] border border-white/8 bg-slate-950/45 p-4 shadow-[0_16px_40px_rgba(0,0,0,0.14)]">
			<div className="flex items-center justify-between gap-3">
				<p className="text-sm font-black text-white">{label}</p>
				<span className="rounded-full border border-white/8 bg-slate-950 px-2.5 py-1 text-xs font-black text-slate-300">
					{selected.length}
				</span>
			</div>

			<div className="mt-3 flex min-h-10 flex-wrap gap-2">
				{selectedChannels.length > 0 ? (
					selectedChannels.map((channel) => (
						<button
							key={channel.id}
							className="inline-flex max-w-full items-center gap-2 rounded-full border border-white/8 bg-white/4 px-3 py-1.5 text-xs font-bold text-slate-100 transition hover:border-orange-300/60 hover:bg-orange-300/10"
							type="button"
							onClick={() => onChange(selected.filter((id) => id !== channel.id))}
						>
							<ChannelTypeBadge channel={channel} compact />
							<span className="truncate">{channel.name}</span>
							<X aria-hidden className="size-3" />
						</button>
					))
				) : (
					<span className="text-sm font-semibold text-slate-600">None selected</span>
				)}
			</div>

			<div className="mt-4 flex flex-wrap items-center gap-2.5">
				<button
					className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-2xl border border-white/8 bg-white/4 px-3 text-[0.72rem] font-bold text-slate-200 transition hover:border-orange-300/35 hover:bg-orange-300/10 hover:text-orange-100"
					type="button"
					onClick={() => setOpen((current) => !current)}
				>
					{open ? 'Hide tree' : 'Browse channels'}
					{open ? <ChevronUp aria-hidden className="size-3.5" /> : <ChevronDown aria-hidden className="size-3.5" />}
				</button>
				<span className="text-[0.68rem] font-semibold text-slate-500">{filteredChannels.length} available</span>
			</div>

			{open ? (
				<div className="mt-4 grid gap-3">
					<SearchField label={`${label} search`} placeholder="Search channels by name or ID" value={query} onChange={setQuery} />
					<div className="max-h-80 overflow-y-auto rounded-2xl border border-white/8 bg-slate-950/55">
						{normalizedQuery ? (
							filteredChannels.length > 0 ? (
								filteredChannels.map((channel) => (
									<ChannelRow
										key={channel.id}
										channel={channel}
										categoryLabel={channel.parentId ? categoryLookup.get(channel.parentId)?.name : undefined}
										depth={channel.parentId ? 1 : 0}
										onSelect={() => onChange([...selected, channel.id])}
									/>
								))
							) : (
								<EmptyPickerState message="No channels match that search." />
							)
						) : treeRows.length > 0 ? (
							treeRows.map((row) =>
								row.kind === 'category' ? (
									<div key={row.key} className="border-b border-white/6 px-3 py-2.5 last:border-b-0">
										<p className="truncate text-[0.68rem] font-black uppercase tracking-[0.22em] text-slate-500">
											{row.category.name}
										</p>
									</div>
								) : (
									<ChannelRow
										key={row.key}
										channel={row.channel}
										categoryLabel={row.categoryLabel}
										depth={row.depth}
										onSelect={() => onChange([...selected, row.channel.id])}
									/>
								)
							)
						) : (
							<EmptyPickerState message="No selectable channels are available." />
						)}
					</div>
				</div>
			) : null}
		</div>
	);
}

export function UserBucketPicker({ label, guildId, knownUsers, selected, onChange, onUsersResolved }: UserBucketPickerProps) {
	const [inputValue, setInputValue] = useState('');
	const [resolving, setResolving] = useState(false);
	const [message, setMessage] = useState<{ tone: 'neutral' | 'error'; text: string } | null>(null);
	const knownUsersById = useMemo(() => new Map(knownUsers.map((user) => [user.id, user])), [knownUsers]);
	const selectedUsers = useMemo(() => selected.map((id) => knownUsersById.get(id) ?? createUnknownUser(id)), [knownUsersById, selected]);

	async function resolveUsers() {
		const parsedIds = splitUserIds(inputValue);
		if (parsedIds.length === 0) {
			setMessage({ tone: 'error', text: 'Enter at least one Discord user ID.' });
			return;
		}

		const invalidIds = parsedIds.filter((id) => !isSnowflakeId(id));
		if (invalidIds.length > 0) {
			setMessage({ tone: 'error', text: `Invalid Discord ID: ${invalidIds[0]}` });
			return;
		}

		const nextIds = [...new Set(parsedIds)].filter((id) => !selected.includes(id));
		if (nextIds.length === 0) {
			setInputValue('');
			setMessage({ tone: 'neutral', text: 'Those users are already added.' });
			return;
		}

		setResolving(true);
		setMessage(null);

		const response = await fetch(`/api/jasper/dashboard/guilds/${guildId}/users/resolve`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ ids: nextIds })
		});

		const payload = (await response.json().catch(() => null)) as DashboardResolveUsersResponse | { error?: string } | null;
		setResolving(false);
		if (!response.ok) {
			setMessage({
				tone: 'error',
				text: payload && 'error' in payload ? (payload.error ?? 'Could not resolve those users.') : 'Could not resolve those users.'
			});
			return;
		}

		const resolvedPayload = payload as DashboardResolveUsersResponse | null;
		const resolvedUsers = resolvedPayload?.users ?? [];
		const missingIds = resolvedPayload?.missingIds ?? [];
		if (resolvedUsers.length > 0) {
			onUsersResolved(resolvedUsers);
			onChange([...new Set([...selected, ...resolvedUsers.map((user: DashboardUser) => user.id)])]);
			setInputValue('');
		}

		if (missingIds.length > 0) {
			setMessage({ tone: 'error', text: `Could not resolve ${formatMissingIds(missingIds)}.` });
			return;
		}

		if (resolvedUsers.length === 0) {
			setMessage({ tone: 'error', text: 'No users were resolved.' });
		}
	}

	return (
		<div className="self-start rounded-[22px] border border-white/8 bg-slate-950/45 p-4 shadow-[0_16px_40px_rgba(0,0,0,0.14)]">
			<div className="flex items-center justify-between gap-3">
				<p className="text-sm font-black text-white">{label}</p>
				<span className="rounded-full border border-white/8 bg-slate-950 px-2.5 py-1 text-xs font-black text-slate-300">
					{selected.length}
				</span>
			</div>

			<div className="mt-3 flex min-h-10 flex-wrap gap-2">
				{selectedUsers.length > 0 ? (
					selectedUsers.map((user) => (
						<button
							key={user.id}
							className="inline-flex max-w-full items-center gap-2 rounded-full border border-white/8 bg-white/4 px-2.5 py-1.5 text-xs font-bold text-slate-100 transition hover:border-orange-300/60 hover:bg-orange-300/10"
							type="button"
							onClick={() => onChange(selected.filter((id) => id !== user.id))}
						>
							<UserAvatar user={user} />
							<span className="max-w-[12rem] truncate">{user.label}</span>
							<X aria-hidden className="size-3" />
						</button>
					))
				) : (
					<span className="text-sm font-semibold text-slate-600">None selected</span>
				)}
			</div>

			<div className="mt-4 flex gap-2">
				<label className="relative block min-w-0 flex-1">
					<span className="sr-only">{label} input</span>
					<UserRoundCog aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
					<input
						className="h-11 w-full rounded-2xl border border-white/10 bg-slate-950/80 pl-11 pr-4 text-sm font-semibold text-white outline-none transition placeholder:text-slate-600 focus:border-orange-300 focus:ring-2 focus:ring-orange-300/20"
						placeholder="Paste Discord user IDs"
						value={inputValue}
						onChange={(event) => setInputValue(event.target.value)}
						onKeyDown={(event) => {
							if (event.key !== 'Enter') return;
							event.preventDefault();
							void resolveUsers();
						}}
					/>
				</label>
				<button
					className="inline-flex h-11 shrink-0 items-center gap-2 rounded-2xl border border-orange-300/20 bg-orange-300/10 px-4 text-sm font-black text-orange-100 transition hover:border-orange-300/35 hover:bg-orange-300/14 disabled:cursor-not-allowed disabled:opacity-50"
					type="button"
					disabled={resolving}
					onClick={() => void resolveUsers()}
				>
					{resolving ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Plus aria-hidden className="size-4" />}
					{resolving ? 'Resolving' : 'Add user'}
				</button>
			</div>

			<p className={message?.tone === 'error' ? 'mt-3 text-xs font-semibold text-red-200' : 'mt-3 text-xs font-semibold text-slate-500'}>
				{message?.text ?? 'Paste one or more Discord user IDs and press Enter to turn them into badges.'}
			</p>
		</div>
	);
}

function SearchField({
	label,
	placeholder,
	value,
	onChange
}: {
	label: string;
	placeholder: string;
	value: string;
	onChange: (value: string) => void;
}) {
	return (
		<label className="relative block">
			<span className="sr-only">{label}</span>
			<Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
			<input
				className="h-11 w-full rounded-2xl border border-white/10 bg-slate-950/80 pl-11 pr-4 text-sm font-semibold text-white outline-none transition placeholder:text-slate-600 focus:border-orange-300 focus:ring-2 focus:ring-orange-300/20"
				placeholder={placeholder}
				value={value}
				onChange={(event) => onChange(event.target.value)}
			/>
		</label>
	);
}

function RoleIdentity({ role, compact = false }: { role: DashboardRole; compact?: boolean }) {
	if (role.iconUrl) {
		return <img className={compact ? 'size-4 rounded-sm object-cover' : 'size-5 rounded-md object-cover'} src={role.iconUrl} alt="" />;
	}

	if (role.unicodeEmoji) {
		return <span className={compact ? 'text-sm leading-none' : 'text-base leading-none'}>{role.unicodeEmoji}</span>;
	}

	return (
		<span
			className={compact ? 'size-3 rounded-full border border-white/10' : 'size-3.5 rounded-full border border-white/10'}
			style={{ backgroundColor: getRoleAccentColor(role.color) }}
		/>
	);
}

function ChannelRow({
	channel,
	categoryLabel,
	depth,
	onSelect
}: {
	channel: DashboardChannel;
	categoryLabel?: string;
	depth: number;
	onSelect: () => void;
}) {
	return (
		<button
			className={`flex w-full items-center gap-3 border-b border-white/6 py-3 pr-3 text-left transition hover:bg-white/4 last:border-b-0 ${
				depth > 0 ? 'pl-7' : 'pl-3'
			}`}
			type="button"
			onClick={onSelect}
		>
			<ChannelTypeBadge channel={channel} />
			<div className="min-w-0 flex-1">
				<p className="truncate text-sm font-bold text-slate-100">{channel.name}</p>
				<p className="truncate text-[0.72rem] font-medium text-slate-500">
					{categoryLabel ? `${categoryLabel} · ` : ''}
					{channel.id}
				</p>
			</div>
			<span className="rounded-full border border-white/8 bg-white/4 px-2.5 py-1 text-[0.68rem] font-black uppercase tracking-[0.16em] text-slate-300">
				Add
			</span>
		</button>
	);
}

function ChannelTypeBadge({ channel, compact = false }: { channel: DashboardChannel; compact?: boolean }) {
	return (
		<span
			className={
				compact
					? 'inline-flex h-5 items-center rounded-md border border-white/8 bg-slate-950/85 px-1.5 text-[0.6rem] font-black uppercase tracking-[0.16em] text-slate-400'
					: 'inline-flex h-6 items-center rounded-lg border border-white/8 bg-slate-950/85 px-2 text-[0.62rem] font-black uppercase tracking-[0.16em] text-slate-400'
			}
		>
			{channelTypeShortLabel(channel.type)}
		</span>
	);
}

function EmptyPickerState({ message }: { message: string }) {
	return <p className="px-4 py-5 text-sm font-semibold text-slate-500">{message}</p>;
}

function UserAvatar({ user }: { user: DashboardUser }) {
	return user.avatarUrl ? (
		<img className="size-5 rounded-full object-cover" src={user.avatarUrl} alt="" />
	) : (
		<span className="grid size-5 place-items-center rounded-full bg-white/8 text-[0.62rem] font-black text-slate-300">
			{user.label.slice(0, 1).toUpperCase()}
		</span>
	);
}

function buildChannelTreeRows(channels: DashboardChannel[]) {
	const sortedChannels = [...channels].sort(compareDashboardChannels);
	const categories = new Map(sortedChannels.filter(isCategoryChannel).map((channel) => [channel.id, channel]));
	const children = new Map<string, DashboardChannel[]>();
	const renderedChannelIds = new Set<string>();
	const renderedCategoryIds = new Set<string>();
	const rows: ChannelTreeRow[] = [];

	for (const channel of sortedChannels) {
		if (!channel.selectable || !channel.parentId) continue;
		const current = children.get(channel.parentId) ?? [];
		current.push(channel);
		children.set(channel.parentId, current);
	}

	for (const channel of sortedChannels) {
		if (isCategoryChannel(channel)) {
			const categoryChildren = (children.get(channel.id) ?? []).sort(compareDashboardChannels);
			if (categoryChildren.length === 0) continue;
			if (!renderedCategoryIds.has(channel.id)) {
				renderedCategoryIds.add(channel.id);
				rows.push({ kind: 'category', key: `category:${channel.id}`, category: channel });
			}

			for (const child of categoryChildren) {
				if (renderedChannelIds.has(child.id)) continue;
				renderedChannelIds.add(child.id);
				rows.push({
					kind: 'channel',
					key: `channel:${child.id}`,
					channel: child,
					depth: 1,
					categoryLabel: channel.name
				});
			}

			continue;
		}

		if (!channel.selectable || channel.parentId || renderedChannelIds.has(channel.id)) continue;
		renderedChannelIds.add(channel.id);
		rows.push({ kind: 'channel', key: `channel:${channel.id}`, channel, depth: 0 });
	}

	for (const channel of sortedChannels) {
		if (!channel.selectable || renderedChannelIds.has(channel.id)) continue;
		const category = channel.parentId ? categories.get(channel.parentId) : null;
		if (category && !renderedCategoryIds.has(category.id)) {
			renderedCategoryIds.add(category.id);
			rows.push({ kind: 'category', key: `category:${category.id}`, category });
		}

		renderedChannelIds.add(channel.id);
		rows.push({
			kind: 'channel',
			key: `channel:${channel.id}`,
			channel,
			depth: category ? 1 : 0,
			categoryLabel: category?.name
		});
	}

	return rows;
}

function matchesRoleQuery(role: DashboardRole, query: string) {
	return role.name.toLowerCase().includes(query) || role.id.includes(query);
}

function matchesChannelQuery(channel: DashboardChannel, query: string) {
	return channel.name.toLowerCase().includes(query) || channel.id.includes(query);
}

function normalizeQuery(value: string) {
	return value.trim().toLowerCase();
}

function createUnknownRole(id: string): DashboardRole {
	return {
		id,
		name: id,
		color: DEFAULT_ROLE_COLOR,
		position: 0,
		iconUrl: null,
		unicodeEmoji: null
	};
}

function createUnknownChannel(id: string): DashboardChannel {
	return {
		id,
		name: id,
		type: 0,
		parentId: null,
		position: 0,
		selectable: true
	};
}

function createUnknownUser(id: string): DashboardUser {
	return { id, label: id, avatarUrl: null };
}

function getRoleAccentColor(color: string) {
	return color.toLowerCase() === '#000000' ? DEFAULT_ROLE_COLOR : color;
}

function getRoleNameStyle(role: DashboardRole): CSSProperties | undefined {
	const accent = getRoleAccentColor(role.color);
	return accent ? { color: accent } : undefined;
}

function compareDashboardChannels(left: DashboardChannel, right: DashboardChannel) {
	if (left.position !== right.position) return left.position - right.position;
	if (left.type !== right.type) return left.type - right.type;
	return left.name.localeCompare(right.name);
}

function isCategoryChannel(channel: DashboardChannel) {
	return channel.type === GUILD_CATEGORY_TYPE;
}

function channelTypeShortLabel(type: number) {
	if (type === 15) return 'forum';
	if (type === 16) return 'media';
	if (type === 13) return 'stage';
	if (type === 5) return 'news';
	if (type === 2) return 'voice';
	return 'text';
}

function splitUserIds(value: string) {
	return value
		.split(/[\s,]+/)
		.map((entry) => entry.trim())
		.filter(Boolean);
}

function isSnowflakeId(value: string) {
	return /^\d{1,20}$/.test(value);
}

function formatMissingIds(ids: string[]) {
	if (ids.length === 1) return ids[0];
	if (ids.length === 2) return `${ids[0]} and ${ids[1]}`;
	return `${ids.slice(0, 2).join(', ')} and ${ids.length - 2} more IDs`;
}
