'use client';

import {
	Braces,
	ArrowUpDown,
	Eye,
	FileText,
	ImageIcon,
	LinkIcon,
	ListChecks,
	Loader2,
	MessageSquare,
	Minus,
	MousePointerClick,
	PanelTop,
	Pencil,
	Plus,
	Save,
	Search,
	Trash2,
	Type,
	X
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type React from 'react';
import { DiscohookTagEditorFrame, type DiscohookTagEditorFrameHandle } from '@/components/DiscohookTagEditorFrame';
import { isComponentsV2SupportTagMessageData } from '@/lib/discohookSupportTags';
import type { SupportTag, SupportTagEmbed, SupportTagMessageData, SupportTagResponse } from '@/lib/types';

interface SupportTagsManagerProps {
	guildId: string;
	botProfile: {
		username: string;
		avatarUrl: string | null;
	} | null;
	initialTags: SupportTag[];
	canCreate: boolean;
	canEdit: boolean;
	canDelete: boolean;
}

type EditorMode = 'standard' | 'componentsV2';
type ComponentDraft =
	| TextComponentDraft
	| ContainerComponentDraft
	| SectionComponentDraft
	| SeparatorComponentDraft
	| MediaGalleryComponentDraft
	| FileComponentDraft
	| ActionRowComponentDraft
	| RawComponentDraft;
type ComponentKind = ComponentDraft['kind'];
type ActionRowChildDraft = ButtonDraft | SelectMenuDraft | RawActionRowChildDraft;
type SectionAccessoryDraft = ThumbnailAccessoryDraft | ButtonAccessoryDraft | RawAccessoryDraft;
type SelectMenuType = 3 | 5 | 6 | 7 | 8;

interface FieldDraft {
	draftId: string;
	name: string;
	value: string;
	inline: boolean;
}

interface EmbedDraft {
	title: string;
	url: string;
	description: string;
	useColor: boolean;
	color: string;
	timestamp: string;
	authorName: string;
	authorUrl: string;
	authorIconUrl: string;
	imageUrl: string;
	thumbnailUrl: string;
	footer: string;
	footerIconUrl: string;
	fields: FieldDraft[];
}

interface BaseComponentDraft {
	draftId: string;
	apiId: string;
}

interface TextDisplayDraft extends BaseComponentDraft {
	content: string;
}

interface TextComponentDraft extends TextDisplayDraft {
	kind: 'text';
}

interface ContainerComponentDraft extends BaseComponentDraft {
	kind: 'container';
	useAccent: boolean;
	accentColor: string;
	spoiler: boolean;
	children: ComponentDraft[];
}

interface SectionComponentDraft extends BaseComponentDraft {
	kind: 'section';
	texts: TextDisplayDraft[];
	accessory: SectionAccessoryDraft;
}

interface SeparatorComponentDraft extends BaseComponentDraft {
	kind: 'separator';
	divider: boolean;
	spacing: '' | '1' | '2';
}

interface MediaGalleryItemDraft {
	draftId: string;
	url: string;
	description: string;
	spoiler: boolean;
}

interface MediaGalleryComponentDraft extends BaseComponentDraft {
	kind: 'mediaGallery';
	items: MediaGalleryItemDraft[];
}

interface FileComponentDraft extends BaseComponentDraft {
	kind: 'file';
	url: string;
}

interface ActionRowComponentDraft extends BaseComponentDraft {
	kind: 'actionRow';
	children: ActionRowChildDraft[];
}

interface ButtonDraft {
	draftId: string;
	kind: 'button';
	style: number;
	label: string;
	customId: string;
	url: string;
	skuId: string;
	disabled: boolean;
	emojiName: string;
	emojiId: string;
	emojiAnimated: boolean;
}

interface SelectOptionDraft {
	draftId: string;
	label: string;
	value: string;
	description: string;
	default: boolean;
	emojiName: string;
	emojiId: string;
	emojiAnimated: boolean;
}

interface SelectDefaultValueDraft {
	draftId: string;
	id: string;
	type: 'user' | 'role' | 'channel';
}

interface SelectMenuDraft {
	draftId: string;
	kind: 'select';
	selectType: SelectMenuType;
	customId: string;
	placeholder: string;
	minValues: string;
	maxValues: string;
	disabled: boolean;
	options: SelectOptionDraft[];
	defaultValues: SelectDefaultValueDraft[];
	channelTypes: string;
}

interface ThumbnailAccessoryDraft extends BaseComponentDraft {
	kind: 'thumbnail';
	url: string;
	description: string;
	spoiler: boolean;
}

interface ButtonAccessoryDraft {
	kind: 'buttonAccessory';
	button: ButtonDraft;
}

interface RawAccessoryDraft {
	draftId: string;
	kind: 'rawAccessory';
	rawJson: string;
}

interface RawActionRowChildDraft {
	draftId: string;
	kind: 'rawActionChild';
	rawJson: string;
}

interface RawComponentDraft extends BaseComponentDraft {
	kind: 'raw';
	rawJson: string;
}

interface TagDraft {
	name: string;
	mode: EditorMode;
	content: string;
	embeds: EmbedDraft[];
	components: ComponentDraft[];
}

const componentsV2Flag = 32_768;
const componentTypes = {
	actionRow: 1,
	button: 2,
	stringSelect: 3,
	userSelect: 5,
	roleSelect: 6,
	mentionableSelect: 7,
	channelSelect: 8,
	section: 9,
	textDisplay: 10,
	thumbnail: 11,
	mediaGallery: 12,
	file: 13,
	separator: 14,
	container: 17
} as const;
const separatorSpacing = [
	{ label: 'Default', value: '' },
	{ label: 'Small', value: '1' },
	{ label: 'Large', value: '2' }
] as const;
const buttonStyles = [
	{ label: 'Primary', value: 1 },
	{ label: 'Secondary', value: 2 },
	{ label: 'Success', value: 3 },
	{ label: 'Danger', value: 4 },
	{ label: 'Link', value: 5 },
	{ label: 'Premium', value: 6 }
];
const selectTypes: { label: string; value: SelectMenuType }[] = [
	{ label: 'String select', value: componentTypes.stringSelect },
	{ label: 'User select', value: componentTypes.userSelect },
	{ label: 'Role select', value: componentTypes.roleSelect },
	{ label: 'Mentionable select', value: componentTypes.mentionableSelect },
	{ label: 'Channel select', value: componentTypes.channelSelect }
];
const componentPickerOptions: { label: string; value: ComponentKind; icon: React.ReactNode; containerAllowed: boolean }[] = [
	{ label: 'Text display', value: 'text', icon: <Type aria-hidden className="size-4" />, containerAllowed: true },
	{ label: 'Container', value: 'container', icon: <Braces aria-hidden className="size-4" />, containerAllowed: false },
	{ label: 'Section', value: 'section', icon: <PanelTop aria-hidden className="size-4" />, containerAllowed: true },
	{ label: 'Media gallery', value: 'mediaGallery', icon: <ImageIcon aria-hidden className="size-4" />, containerAllowed: true },
	{ label: 'Separator', value: 'separator', icon: <Minus aria-hidden className="size-4" />, containerAllowed: true },
	{ label: 'Action row', value: 'actionRow', icon: <MousePointerClick aria-hidden className="size-4" />, containerAllowed: true },
	{ label: 'File', value: 'file', icon: <FileText aria-hidden className="size-4" />, containerAllowed: true }
];

interface TagEditorSession {
	editorKey: string;
	originalName: string | null;
	name: string;
	initialMessageData: SupportTagMessageData | null;
	messageData: SupportTagMessageData | null;
}

type TagSortMode = 'name' | 'updated' | 'uses';

const tagSortOptions: { label: string; value: TagSortMode }[] = [
	{ label: 'Name', value: 'name' },
	{ label: 'Recently updated', value: 'updated' },
	{ label: 'Most used', value: 'uses' }
];

export function SupportTagsManager({ guildId, botProfile, initialTags, canCreate, canEdit, canDelete }: SupportTagsManagerProps) {
	const [tags, setTags] = useState(initialTags);
	const [query, setQuery] = useState('');
	const [sortMode, setSortMode] = useState<TagSortMode>('name');
	const [previewTag, setPreviewTag] = useState<SupportTag | null>(null);
	const [editorSession, setEditorSession] = useState<TagEditorSession | null>(null);
	const [confirmDelete, setConfirmDelete] = useState<SupportTag | null>(null);
	const [saving, setSaving] = useState(false);
	const [deletingName, setDeletingName] = useState<string | null>(null);
	const [editorError, setEditorError] = useState<string | null>(null);
	const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
	const filteredTags = useMemo(() => filterAndSortTags(tags, query, sortMode), [query, sortMode, tags]);
	const componentTagCount = useMemo(() => tags.filter((tag) => isComponentsV2SupportTagMessageData(tag.messageData)).length, [tags]);

	function openNewTag() {
		if (!canCreate) return;
		setEditorError(null);
		setMessage(null);
		setEditorSession({
			editorKey: `new:${Date.now()}`,
			originalName: null,
			name: '',
			initialMessageData: null,
			messageData: null
		});
	}

	function openEditTag(tag: SupportTag) {
		if (!canEdit) return;
		setEditorError(null);
		setMessage(null);
		setEditorSession({
			editorKey: `tag:${tag.id}:${tag.updatedAt}`,
			originalName: tag.name,
			name: tag.name,
			initialMessageData: tag.messageData,
			messageData: tag.messageData
		});
	}

	async function saveEditorSession(messageDataOverride?: SupportTagMessageData) {
		if (!editorSession) return;
		setEditorError(null);
		setMessage(null);
		if (editorSession.originalName ? !canEdit : !canCreate) {
			setEditorError('You do not have permission to save support tags.');
			return;
		}

		const tagName = editorSession.name.trim();
		if (!tagName) {
			setEditorError('Tag name is required.');
			return;
		}

		const messageData = messageDataOverride ?? editorSession.messageData;
		if (!messageData) {
			setEditorError('Tag message needs content, embeds, or components.');
			return;
		}

		setSaving(true);
		const response = await fetch(
			`/api/jasper/dashboard/guilds/${guildId}/plugins/support/tags${editorSession.originalName ? `/${encodeURIComponent(editorSession.originalName)}` : ''
			}`,
			{
				method: editorSession.originalName ? 'PATCH' : 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ name: tagName, messageData })
			}
		);
		setSaving(false);

		const payload = (await response.json().catch(() => null)) as (SupportTagResponse & { error?: string }) | null;
		if (!response.ok || !payload?.tag) {
			setEditorError(payload?.error ?? 'Unable to save support tag.');
			return;
		}

		setTags((currentTags) => {
			const withoutOld = currentTags.filter((tag) => tag.name !== editorSession.originalName && tag.name !== payload.tag.name);
			return [...withoutOld, payload.tag].sort((left, right) => left.name.localeCompare(right.name));
		});
		setPreviewTag((currentTag) =>
			currentTag?.name === editorSession.originalName || currentTag?.name === payload.tag.name ? payload.tag : currentTag
		);
		setEditorSession(null);
		setMessage({ tone: 'success', text: `Saved ${payload.tag.name}.` });
	}

	async function deleteTag(tag: SupportTag) {
		if (!canDelete) return;
		setDeletingName(tag.name);
		setMessage(null);
		const response = await fetch(`/api/jasper/dashboard/guilds/${guildId}/plugins/support/tags/${encodeURIComponent(tag.name)}`, {
			method: 'DELETE'
		});
		setDeletingName(null);

		if (!response.ok) {
			const payload = (await response.json().catch(() => null)) as { error?: string } | null;
			setMessage({ tone: 'error', text: payload?.error ?? 'Unable to delete support tag.' });
			return;
		}

		setTags((currentTags) => currentTags.filter((currentTag) => currentTag.name !== tag.name));
		setConfirmDelete(null);
		setPreviewTag((currentTag) => (currentTag?.name === tag.name ? null : currentTag));
		setEditorSession((currentSession) => (currentSession?.originalName === tag.name ? null : currentSession));
		setMessage({ tone: 'success', text: `Deleted ${tag.name}.` });
	}

	return (
		<section className="rounded-[30px] border border-white/10 bg-[linear-gradient(180deg,rgba(10,20,34,0.9),rgba(7,17,31,0.92))] p-6 shadow-[0_30px_80px_rgba(0,0,0,0.3)] sm:p-7">
			<div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
				<div>
					<p className="text-[0.68rem] font-black uppercase tracking-[0.22em] text-orange-100/80">Message library</p>
					<h2 className="mt-2 text-2xl font-black text-white">Support tags</h2>
					<p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
						Build reusable replies with full embeds and selectable Components V2 blocks.
					</p>
					<div className="mt-4 flex flex-wrap gap-2">
						<AccessPill label="Tag library" />
						{canCreate || canEdit ? <AccessPill label="Tag editing" tone="success" /> : null}
						{canDelete ? <AccessPill label="Tag deletion" tone="danger" /> : null}
						{!canCreate && !canEdit && !canDelete ? <AccessPill label="Read only" /> : null}
					</div>
				</div>
				{canCreate ? (
					<button
						className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-white/8 px-4 text-sm font-black text-white transition hover:bg-white/12"
						type="button"
						onClick={openNewTag}
					>
						<Plus aria-hidden className="size-4" />
						New tag
					</button>
				) : null}
			</div>

			{message ? (
				<p
					className={
						message.tone === 'success'
							? 'mt-5 rounded-2xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm font-semibold text-emerald-200'
							: 'mt-5 rounded-2xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm font-semibold text-red-200'
					}
				>
					{message.text}
				</p>
			) : null}

			<div className="mt-6 grid gap-4 rounded-[24px] border border-white/8 bg-slate-950/35 p-4 lg:grid-cols-[minmax(0,1fr)_14rem] lg:items-end">
				<div>
					<div className="flex flex-wrap gap-2">
						<TagMetric label="Total" value={tags.length.toLocaleString('en-US')} />
						<TagMetric label="Components V2" value={componentTagCount.toLocaleString('en-US')} />
						<TagMetric label="Standard" value={(tags.length - componentTagCount).toLocaleString('en-US')} />
					</div>
					<label className="mt-4 flex min-h-11 items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 text-sm font-semibold text-slate-300 focus-within:border-orange-300/40 focus-within:bg-white/7">
						<Search aria-hidden className="size-4 text-slate-500" />
						<span className="sr-only">Search support tags</span>
						<input
							className="min-w-0 flex-1 bg-transparent text-white outline-none placeholder:text-slate-500"
							value={query}
							placeholder="Search name, title, or content"
							onChange={(event) => setQuery(event.target.value)}
						/>
					</label>
				</div>

				<label className="grid gap-2 text-sm font-bold text-slate-300">
					<span className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-[0.16em] text-slate-500">
						<ArrowUpDown aria-hidden className="size-3.5" />
						Sort
					</span>
					<select
						className="h-11 rounded-2xl border border-white/10 bg-slate-950/70 px-3 text-sm font-bold text-white outline-none transition focus:border-orange-300/40"
						value={sortMode}
						onChange={(event) => setSortMode(event.target.value as TagSortMode)}
					>
						{tagSortOptions.map((option) => (
							<option key={option.value} value={option.value}>
								{option.label}
							</option>
						))}
					</select>
				</label>
			</div>

			<div className="mt-6 grid gap-3">
				{tags.length === 0 ? <EmptyTagsState onCreate={canCreate ? openNewTag : undefined} /> : null}
				{tags.length > 0 && filteredTags.length === 0 ? <NoMatchingTagsState query={query} onClear={() => setQuery('')} /> : null}
				{filteredTags.length > 0 ? (
					<div className="hidden grid-cols-[minmax(0,1.4fr)_8rem_10rem_minmax(14rem,auto)] gap-3 px-4 text-[0.68rem] font-black uppercase tracking-[0.16em] text-slate-500 lg:grid">
						<span>Tag</span>
						<span>Type</span>
						<span>Activity</span>
						<span className="text-right">Actions</span>
					</div>
				) : null}
				{filteredTags.map((tag) => (
					<TagListRow
						key={tag.id}
						tag={tag}
						deleting={deletingName === tag.name}
						canEdit={canEdit}
						canDelete={canDelete}
						onPreview={() => setPreviewTag(tag)}
						onEdit={() => openEditTag(tag)}
						onDelete={() => setConfirmDelete(tag)}
					/>
				))}
			</div>

			{editorSession ? (
				<SupportTagEditorDialog
					session={editorSession}
					botProfile={botProfile}
					saving={saving}
					error={editorError}
					onClose={() => setEditorSession(null)}
					onNameChange={(name) => {
						setEditorError(null);
						setEditorSession((currentSession) => (currentSession ? { ...currentSession, name } : currentSession));
					}}
					onMessageDataChange={(messageData) => {
						setEditorError(null);
						setEditorSession((currentSession) => (currentSession ? { ...currentSession, messageData } : currentSession));
					}}
					onError={setEditorError}
					onSave={saveEditorSession}
				/>
			) : null}

			{confirmDelete && canDelete ? (
				<DeleteTagDialog
					tag={confirmDelete}
					deleting={deletingName === confirmDelete.name}
					onCancel={() => setConfirmDelete(null)}
					onConfirm={() => void deleteTag(confirmDelete)}
				/>
			) : null}

			{previewTag ? (
				<TagPreviewDrawer
					tag={previewTag}
					canEdit={canEdit}
					canDelete={canDelete}
					deleting={deletingName === previewTag.name}
					onClose={() => setPreviewTag(null)}
					onEdit={() => openEditTag(previewTag)}
					onDelete={() => setConfirmDelete(previewTag)}
				/>
			) : null}
		</section>
	);
}

function filterAndSortTags(tags: SupportTag[], query: string, sortMode: TagSortMode) {
	const normalizedQuery = query.trim().toLowerCase();
	const filtered = normalizedQuery
		? tags.filter((tag) => [tag.name, tag.title ?? '', tag.content ?? ''].some((value) => value.toLowerCase().includes(normalizedQuery)))
		: tags;

	return [...filtered].sort((left, right) => {
		if (sortMode === 'updated') return compareTimestamp(right.updatedAt, left.updatedAt) || left.name.localeCompare(right.name);
		if (sortMode === 'uses') return right.uses - left.uses || left.name.localeCompare(right.name);
		return left.name.localeCompare(right.name);
	});
}

function compareTimestamp(left: string | null, right: string | null) {
	return new Date(left ?? 0).getTime() - new Date(right ?? 0).getTime();
}

function TagMetric({ label, value }: { label: string; value: string }) {
	return (
		<span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-black text-slate-300">
			<span className="text-slate-500">{label}</span>
			<span className="text-white">{value}</span>
		</span>
	);
}

function AccessPill({ label, tone = 'neutral' }: { label: string; tone?: 'success' | 'danger' | 'neutral' }) {
	const className = {
		success: 'border-emerald-300/25 bg-emerald-300/12 text-emerald-200',
		danger: 'border-red-300/25 bg-red-300/12 text-red-200',
		neutral: 'border-white/10 bg-white/5 text-slate-300'
	}[tone];

	return <span className={`rounded-full border px-2.5 py-1 text-xs font-black ${className}`}>{label}</span>;
}

function EmptyTagsState({ onCreate }: { onCreate?: () => void }) {
	return (
		<div className="rounded-[24px] border border-dashed border-white/10 bg-white/4 px-5 py-10 text-center">
			<p className="text-sm font-black text-white">No tags yet.</p>
			{onCreate ? (
				<button
					className="mt-4 inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-white/8 px-4 text-sm font-black text-white transition hover:bg-white/12"
					type="button"
					onClick={onCreate}
				>
					<Plus aria-hidden className="size-4" />
					New tag
				</button>
			) : null}
		</div>
	);
}

function NoMatchingTagsState({ query, onClear }: { query: string; onClear: () => void }) {
	return (
		<div className="rounded-[24px] border border-dashed border-white/10 bg-white/4 px-5 py-8 text-center">
			<p className="text-sm font-black text-white">No tags found.</p>
			<p className="mt-2 text-sm font-semibold text-slate-400">{query.trim()}</p>
			<button
				className="mt-4 inline-flex h-10 items-center justify-center rounded-xl bg-white/8 px-4 text-sm font-black text-white transition hover:bg-white/12"
				type="button"
				onClick={onClear}
			>
				Clear search
			</button>
		</div>
	);
}

function TagListRow({
	tag,
	deleting,
	canEdit,
	canDelete,
	onPreview,
	onEdit,
	onDelete
}: {
	tag: SupportTag;
	deleting: boolean;
	canEdit: boolean;
	canDelete: boolean;
	onPreview: () => void;
	onEdit: () => void;
	onDelete: () => void;
}) {
	const isComponentsV2 = isComponentsV2SupportTagMessageData(tag.messageData);
	return (
		<article className="grid gap-4 rounded-[24px] border border-white/8 bg-white/4 p-4 lg:grid-cols-[minmax(0,1.4fr)_8rem_10rem_minmax(14rem,auto)] lg:items-center">
			<div className="min-w-0">
				<div className="flex flex-wrap items-center gap-2">
					<h3 className="truncate text-base font-black text-white">{tag.name}</h3>
				</div>
				<p className="mt-2 line-clamp-2 text-sm font-semibold leading-6 text-slate-400">{tag.content || 'Rich support tag'}</p>
			</div>
			<div>
				<span className="rounded-full border border-white/10 bg-slate-950/50 px-2.5 py-1 text-[0.68rem] font-black uppercase tracking-[0.16em] text-slate-400">
					{isComponentsV2 ? 'Components V2' : 'Standard'}
				</span>
			</div>
			<div className="grid gap-1 text-sm font-semibold text-slate-400">
				<span className="text-white">{tag.uses.toLocaleString('en-US')} use(s)</span>
				<span className="text-xs text-slate-500">{formatDate(tag.updatedAt)}</span>
			</div>
			<div className="flex shrink-0 flex-wrap gap-2 lg:justify-end">
				<button
					className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-white/8 px-3 text-sm font-black text-white transition hover:bg-white/12"
					type="button"
					onClick={onPreview}
				>
					<Eye aria-hidden className="size-4" />
					Preview
				</button>
				{canEdit || canDelete ? (
					<>
						{canEdit ? (
							<button
								className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-white/8 px-3 text-sm font-black text-white transition hover:bg-white/12"
								type="button"
								onClick={onEdit}
							>
								<Pencil aria-hidden className="size-4" />
								Edit
							</button>
						) : null}
						{canDelete ? (
							<button
								className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-red-300/20 bg-red-300/10 px-3 text-sm font-black text-red-100 transition hover:bg-red-300/14 disabled:cursor-not-allowed disabled:opacity-60"
								type="button"
								disabled={deleting}
								onClick={onDelete}
							>
								{deleting ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Trash2 aria-hidden className="size-4" />}
								Delete
							</button>
						) : null}
					</>
				) : null}
			</div>
		</article>
	);
}

function TagPreviewDrawer({
	tag,
	canEdit,
	canDelete,
	deleting,
	onClose,
	onEdit,
	onDelete
}: {
	tag: SupportTag;
	canEdit: boolean;
	canDelete: boolean;
	deleting: boolean;
	onClose: () => void;
	onEdit: () => void;
	onDelete: () => void;
}) {
	const embeds = tag.messageData.embeds ?? [];
	const componentCount = Array.isArray(tag.messageData.components) ? tag.messageData.components.length : 0;
	return (
		<div
			className="fixed inset-0 z-50 flex justify-end bg-slate-950/75 p-3 backdrop-blur-sm sm:p-5"
			role="dialog"
			aria-modal="true"
			aria-label={`Preview ${tag.name}`}
		>
			<div className="flex h-full w-full max-w-xl flex-col overflow-hidden rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,rgba(10,20,34,0.98),rgba(7,17,31,0.98))] shadow-[0_40px_120px_rgba(0,0,0,0.45)]">
				<div className="flex shrink-0 items-start justify-between gap-3 border-b border-white/10 px-5 py-4">
					<div className="min-w-0">
						<p className="text-[0.68rem] font-black uppercase tracking-[0.18em] text-orange-100/80">Support tag</p>
						<h3 className="mt-1 truncate text-xl font-black text-white">{tag.name}</h3>
						<p className="mt-2 text-sm font-semibold text-slate-400">Updated {formatDate(tag.updatedAt)}</p>
					</div>
					<button
						className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl text-slate-300 transition hover:bg-white/8 hover:text-white"
						type="button"
						onClick={onClose}
						aria-label="Close preview"
					>
						<X aria-hidden className="size-5" />
					</button>
				</div>

				<div className="min-h-0 grow overflow-y-auto px-5 py-5">
					<div className="grid gap-3 sm:grid-cols-3">
						<TagPreviewMetric label="Uses" value={tag.uses.toLocaleString('en-US')} />
						<TagPreviewMetric label="Embeds" value={embeds.length.toLocaleString('en-US')} />
						<TagPreviewMetric label="Blocks" value={componentCount.toLocaleString('en-US')} />
					</div>

					<div className="mt-5 rounded-[24px] border border-white/10 bg-slate-950/45 p-4">
						{tag.title ? <h4 className="text-base font-black text-white">{tag.title}</h4> : null}
						<p className="whitespace-pre-wrap break-words text-sm font-semibold leading-6 text-slate-300">
							{tag.content || tag.messageData.content || 'Rich support tag'}
						</p>
						{tag.imageUrl ? <img className="mt-4 max-h-72 w-full rounded-2xl object-cover" src={tag.imageUrl} alt="" /> : null}
					</div>

					{embeds.length > 0 ? (
						<div className="mt-5 grid gap-3">
							{embeds.slice(0, 4).map((embed, index) => (
								<div key={`${tag.id}:embed:${index}`} className="rounded-[20px] border border-white/8 bg-white/4 p-4">
									<p className="text-xs font-black uppercase tracking-[0.16em] text-slate-500">Embed {index + 1}</p>
									{embed.title ? <p className="mt-2 text-sm font-black text-white">{embed.title}</p> : null}
									{embed.description ? (
										<p className="mt-2 line-clamp-4 text-sm leading-6 text-slate-400">{embed.description}</p>
									) : null}
									{embed.fields?.length ? (
										<p className="mt-3 text-xs font-bold text-slate-500">{embed.fields.length} field(s)</p>
									) : null}
								</div>
							))}
						</div>
					) : null}
				</div>

				<div className="flex shrink-0 flex-col-reverse gap-2 border-t border-white/10 px-5 py-4 sm:flex-row sm:justify-end">
					<button
						className="inline-flex h-11 items-center justify-center rounded-2xl bg-white/8 px-4 text-sm font-black text-white transition hover:bg-white/12"
						type="button"
						onClick={onClose}
					>
						Close
					</button>
					{canEdit ? (
						<button
							className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-white/8 px-4 text-sm font-black text-white transition hover:bg-white/12"
							type="button"
							onClick={onEdit}
						>
							<Pencil aria-hidden className="size-4" />
							Edit
						</button>
					) : null}
					{canDelete ? (
						<button
							className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-red-300/20 bg-red-300/10 px-4 text-sm font-black text-red-100 transition hover:bg-red-300/14 disabled:cursor-not-allowed disabled:opacity-60"
							type="button"
							disabled={deleting}
							onClick={onDelete}
						>
							{deleting ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Trash2 aria-hidden className="size-4" />}
							Delete
						</button>
					) : null}
				</div>
			</div>
		</div>
	);
}

function TagPreviewMetric({ label, value }: { label: string; value: string }) {
	return (
		<div className="rounded-2xl border border-white/8 bg-white/4 px-3 py-3">
			<p className="text-[0.64rem] font-black uppercase tracking-[0.16em] text-slate-500">{label}</p>
			<p className="mt-1 text-sm font-black text-white">{value}</p>
		</div>
	);
}

const dashboardDateTimeFormatter = new Intl.DateTimeFormat('en-US', {
	dateStyle: 'medium',
	timeStyle: 'short',
	timeZone: 'UTC'
});

function formatDate(value: string | null) {
	if (!value) return 'Never';
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? value : dashboardDateTimeFormatter.format(date);
}

function SupportTagEditorDialog({
	session,
	botProfile,
	saving,
	error,
	onClose,
	onNameChange,
	onMessageDataChange,
	onError,
	onSave
}: {
	session: TagEditorSession;
	botProfile: SupportTagsManagerProps['botProfile'];
	saving: boolean;
	error: string | null;
	onClose: () => void;
	onNameChange: (name: string) => void;
	onMessageDataChange: (messageData: SupportTagMessageData) => void;
	onError: (message: string | null) => void;
	onSave: (messageData?: SupportTagMessageData) => Promise<void> | void;
}) {
	const editorFrameRef = useRef<DiscohookTagEditorFrameHandle | null>(null);
	const [requestingState, setRequestingState] = useState(false);
	const isBusy = saving || requestingState;

	useEffect(() => {
		function handleKeyDown(event: KeyboardEvent) {
			if (event.key === 'Escape') onClose();
		}

		window.addEventListener('keydown', handleKeyDown);
		return () => window.removeEventListener('keydown', handleKeyDown);
	}, [onClose]);

	async function saveCurrentEditorPayload() {
		setRequestingState(true);
		onError(null);
		try {
			const messageData = await editorFrameRef.current?.requestMessageData();
			await onSave(messageData);
		} catch (caughtError) {
			const errorMessage = caughtError instanceof Error ? caughtError.message : 'Unable to read the tag editor payload.';
			onError(errorMessage);
		} finally {
			setRequestingState(false);
		}
	}

	return (
		<div
			className="fixed inset-0 z-50 bg-slate-950/85 p-0 backdrop-blur-sm sm:p-4"
			role="dialog"
			aria-modal="true"
			aria-label="Support tag editor"
		>
			<div className="mx-auto flex h-full max-w-[1180px] flex-col overflow-hidden border border-white/10 bg-[linear-gradient(180deg,rgba(10,20,34,0.98),rgba(7,17,31,0.98))] shadow-[0_40px_120px_rgba(0,0,0,0.45)] sm:rounded-[28px]">
				<div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
					<div className="min-w-0">
						<p className="text-[0.68rem] font-black uppercase tracking-[0.18em] text-orange-100/80">Support tag</p>
						<h3 className="truncate text-lg font-black text-white">
							{session.originalName ? `Edit ${session.originalName}` : 'New tag'}
						</h3>
					</div>
					<button
						className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl text-slate-300 transition hover:bg-white/8 hover:text-white"
						type="button"
						onClick={onClose}
						aria-label="Close editor"
					>
						<X aria-hidden className="size-5" />
					</button>
				</div>

				<div className="min-h-0 grow overflow-y-auto px-4 py-4 sm:px-5">
					<div className="grid gap-4">
						<TextInput label="Tag name" value={session.name} placeholder="getting-started" onChange={onNameChange} />
						{error ? (
							<p className="rounded-2xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm font-semibold text-red-200">{error}</p>
						) : null}
						<DiscohookTagEditorFrame
							ref={editorFrameRef}
							editorKey={session.editorKey}
							tagName={session.name}
							botProfile={botProfile}
							initialMessageData={session.initialMessageData}
							frameClassName="h-[70vh] min-h-[540px]"
							onMessageDataChange={onMessageDataChange}
							onSubmitMessageData={(messageData) => void onSave(messageData)}
						/>
					</div>
				</div>

				<div className="flex shrink-0 flex-col-reverse gap-2 border-t border-white/10 px-4 py-3 sm:flex-row sm:justify-end sm:px-5">
					<button
						className="inline-flex h-11 items-center justify-center rounded-2xl bg-white/8 px-4 text-sm font-black text-white transition hover:bg-white/12 disabled:cursor-not-allowed disabled:opacity-60"
						type="button"
						disabled={isBusy}
						onClick={onClose}
					>
						Cancel
					</button>
					<button
						className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(135deg,var(--jasper-orange),var(--jasper-orange-strong))] px-5 text-sm font-black text-slate-950 shadow-[0_18px_36px_rgba(243,165,69,0.25)] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
						type="button"
						disabled={isBusy}
						onClick={() => void saveCurrentEditorPayload()}
					>
						{isBusy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Save aria-hidden className="size-4" />}
						{session.originalName ? 'Save tag' : 'Create tag'}
					</button>
				</div>
			</div>
		</div>
	);
}

function DeleteTagDialog({
	tag,
	deleting,
	onCancel,
	onConfirm
}: {
	tag: SupportTag;
	deleting: boolean;
	onCancel: () => void;
	onConfirm: () => void;
}) {
	return (
		<div
			className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/80 p-4 backdrop-blur-sm"
			role="dialog"
			aria-modal="true"
			aria-label="Delete support tag"
		>
			<div className="w-full max-w-md rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,rgba(10,20,34,0.98),rgba(7,17,31,0.98))] p-5 shadow-[0_30px_90px_rgba(0,0,0,0.45)]">
				<h3 className="text-lg font-black text-white">Delete {tag.name}?</h3>
				<p className="mt-3 text-sm font-semibold leading-6 text-slate-400">
					This support tag will be removed from the dashboard and slash command list.
				</p>
				<div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
					<button
						className="inline-flex h-11 items-center justify-center rounded-2xl bg-white/8 px-4 text-sm font-black text-white transition hover:bg-white/12 disabled:cursor-not-allowed disabled:opacity-60"
						type="button"
						disabled={deleting}
						onClick={onCancel}
					>
						Cancel
					</button>
					<button
						className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-red-300/20 bg-red-300/10 px-4 text-sm font-black text-red-100 transition hover:bg-red-300/14 disabled:cursor-not-allowed disabled:opacity-60"
						type="button"
						disabled={deleting}
						onClick={onConfirm}
					>
						{deleting ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Trash2 aria-hidden className="size-4" />}
						Delete
					</button>
				</div>
			</div>
		</div>
	);
}

function ModeButton({ active, icon, children, onClick }: { active: boolean; icon: React.ReactNode; children: React.ReactNode; onClick: () => void }) {
	return (
		<button
			className={
				active
					? 'inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-300 px-3 text-sm font-black text-slate-950'
					: 'inline-flex h-10 items-center justify-center gap-2 rounded-xl px-3 text-sm font-black text-slate-300 transition hover:bg-white/8 hover:text-white'
			}
			type="button"
			onClick={onClick}
		>
			{icon}
			{children}
		</button>
	);
}

function StandardEditor({ draft, setDraft }: { draft: TagDraft; setDraft: React.Dispatch<React.SetStateAction<TagDraft>> }) {
	return (
		<div className="grid gap-4">
			<TextAreaInput
				label="Content"
				value={draft.content}
				placeholder="Thanks for reaching out, {user}."
				onChange={(content) => setDraft((currentDraft) => ({ ...currentDraft, content }))}
			/>
			<div className="grid gap-3">
				<div className="flex items-center justify-between gap-3">
					<span className="text-sm font-bold text-slate-200">Embeds</span>
					<button
						className="inline-flex h-9 items-center justify-center gap-2 rounded-xl bg-white/8 px-3 text-xs font-black text-white transition hover:bg-white/12"
						type="button"
						onClick={() => setDraft((currentDraft) => ({ ...currentDraft, embeds: [...currentDraft.embeds, emptyEmbedDraft()] }))}
					>
						<Plus aria-hidden className="size-3.5" />
						Add embed
					</button>
				</div>
				{draft.embeds.length === 0 ? (
					<p className="rounded-2xl border border-white/8 bg-slate-950/40 px-4 py-5 text-sm font-semibold text-slate-500">
						No embeds in this tag.
					</p>
				) : null}
				{draft.embeds.map((embed, embedIndex) => (
					<EmbedEditor key={`embed-${embedIndex}`} embed={embed} embedIndex={embedIndex} setDraft={setDraft} />
				))}
			</div>
		</div>
	);
}

function EmbedEditor({
	embed,
	embedIndex,
	setDraft
}: {
	embed: EmbedDraft;
	embedIndex: number;
	setDraft: React.Dispatch<React.SetStateAction<TagDraft>>;
}) {
	function updateEmbed(updater: (currentEmbed: EmbedDraft) => EmbedDraft) {
		setDraft((currentDraft) => ({
			...currentDraft,
			embeds: currentDraft.embeds.map((currentEmbed, currentIndex) => (currentIndex === embedIndex ? updater(currentEmbed) : currentEmbed))
		}));
	}

	return (
		<div className="rounded-2xl border border-white/8 bg-slate-950/40 p-4">
			<div className="mb-3 flex items-center justify-between gap-3">
				<span className="text-sm font-black text-white">Embed {embedIndex + 1}</span>
				<button
					className="inline-flex size-9 items-center justify-center rounded-xl text-slate-400 transition hover:bg-red-300/10 hover:text-red-100"
					type="button"
					title="Remove embed"
					onClick={() =>
						setDraft((currentDraft) => ({
							...currentDraft,
							embeds: currentDraft.embeds.filter((_, currentIndex) => currentIndex !== embedIndex)
						}))
					}
				>
					<Trash2 aria-hidden className="size-4" />
				</button>
			</div>
			<div className="grid gap-3">
				<div className="grid gap-3 md:grid-cols-2">
					<TextInput label="Title" value={embed.title} onChange={(title) => updateEmbed((currentEmbed) => ({ ...currentEmbed, title }))} />
					<TextInput label="Title URL" value={embed.url} onChange={(url) => updateEmbed((currentEmbed) => ({ ...currentEmbed, url }))} />
				</div>
				<TextAreaInput
					label="Description"
					value={embed.description}
					onChange={(description) => updateEmbed((currentEmbed) => ({ ...currentEmbed, description }))}
				/>
				<div className="grid gap-3 md:grid-cols-[8rem_minmax(0,1fr)_minmax(0,1fr)]">
					<label className="grid gap-2">
						<span className="text-sm font-bold text-slate-200">Color</span>
						<input
							className="h-12 w-full rounded-2xl border border-white/10 bg-slate-950 p-1 outline-none transition focus:border-orange-300 focus:ring-2 focus:ring-orange-300/20"
							type="color"
							value={embed.color}
							disabled={!embed.useColor}
							onChange={(event) => updateEmbed((currentEmbed) => ({ ...currentEmbed, color: event.target.value, useColor: true }))}
						/>
					</label>
					<label className="flex h-12 items-end gap-2 text-sm font-bold text-slate-200">
						<input
							className="mb-3 size-5 rounded border-white/10 bg-slate-950 accent-orange-300"
							type="checkbox"
							checked={embed.useColor}
							onChange={(event) => updateEmbed((currentEmbed) => ({ ...currentEmbed, useColor: event.target.checked }))}
						/>
						<span className="mb-2.5">Use color</span>
					</label>
					<TextInput
						label="Timestamp"
						type="datetime-local"
						value={embed.timestamp}
						onChange={(timestamp) => updateEmbed((currentEmbed) => ({ ...currentEmbed, timestamp }))}
					/>
				</div>
				<div className="grid gap-3 md:grid-cols-3">
					<TextInput
						label="Author name"
						value={embed.authorName}
						onChange={(authorName) => updateEmbed((currentEmbed) => ({ ...currentEmbed, authorName }))}
					/>
					<TextInput
						label="Author URL"
						value={embed.authorUrl}
						onChange={(authorUrl) => updateEmbed((currentEmbed) => ({ ...currentEmbed, authorUrl }))}
					/>
					<TextInput
						label="Author icon URL"
						value={embed.authorIconUrl}
						onChange={(authorIconUrl) => updateEmbed((currentEmbed) => ({ ...currentEmbed, authorIconUrl }))}
					/>
				</div>
				<div className="grid gap-3 md:grid-cols-2">
					<TextInput
						label="Image URL"
						value={embed.imageUrl}
						onChange={(imageUrl) => updateEmbed((currentEmbed) => ({ ...currentEmbed, imageUrl }))}
					/>
					<TextInput
						label="Thumbnail URL"
						value={embed.thumbnailUrl}
						onChange={(thumbnailUrl) => updateEmbed((currentEmbed) => ({ ...currentEmbed, thumbnailUrl }))}
					/>
				</div>
				<div className="grid gap-3 md:grid-cols-2">
					<TextInput
						label="Footer"
						value={embed.footer}
						onChange={(footer) => updateEmbed((currentEmbed) => ({ ...currentEmbed, footer }))}
					/>
					<TextInput
						label="Footer icon URL"
						value={embed.footerIconUrl}
						onChange={(footerIconUrl) => updateEmbed((currentEmbed) => ({ ...currentEmbed, footerIconUrl }))}
					/>
				</div>
				<EmbedFieldsEditor embed={embed} updateEmbed={updateEmbed} />
			</div>
		</div>
	);
}

function EmbedFieldsEditor({ embed, updateEmbed }: { embed: EmbedDraft; updateEmbed: (updater: (currentEmbed: EmbedDraft) => EmbedDraft) => void }) {
	return (
		<div className="grid gap-2">
			<div className="flex items-center justify-between gap-3">
				<span className="text-sm font-bold text-slate-200">Fields</span>
				<button
					className="inline-flex h-9 items-center justify-center gap-2 rounded-xl bg-white/8 px-3 text-xs font-black text-white transition hover:bg-white/12"
					type="button"
					onClick={() => updateEmbed((currentEmbed) => ({ ...currentEmbed, fields: [...currentEmbed.fields, emptyFieldDraft()] }))}
				>
					<Plus aria-hidden className="size-3.5" />
					Add field
				</button>
			</div>
			{embed.fields.map((field, fieldIndex) => (
				<div
					key={field.draftId}
					className="grid gap-2 rounded-2xl border border-white/8 bg-black/10 p-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto] md:items-end"
				>
					<TextInput
						label="Name"
						value={field.name}
						onChange={(name) => updateEmbed((currentEmbed) => updateField(currentEmbed, fieldIndex, { name }))}
					/>
					<TextInput
						label="Value"
						value={field.value}
						onChange={(value) => updateEmbed((currentEmbed) => updateField(currentEmbed, fieldIndex, { value }))}
					/>
					<label className="flex h-12 items-center gap-2 text-sm font-bold text-slate-200">
						<input
							className="size-5 rounded border-white/10 bg-slate-950 accent-orange-300"
							type="checkbox"
							checked={field.inline}
							onChange={(event) =>
								updateEmbed((currentEmbed) => updateField(currentEmbed, fieldIndex, { inline: event.target.checked }))
							}
						/>
						Inline
					</label>
					<IconButton
						title="Remove field"
						onClick={() =>
							updateEmbed((currentEmbed) => ({
								...currentEmbed,
								fields: currentEmbed.fields.filter((entry) => entry.draftId !== field.draftId)
							}))
						}
					/>
				</div>
			))}
		</div>
	);
}

function ComponentsEditor({ draft, setDraft }: { draft: TagDraft; setDraft: React.Dispatch<React.SetStateAction<TagDraft>> }) {
	function setComponents(components: ComponentDraft[]) {
		setDraft((currentDraft) => ({ ...currentDraft, components }));
	}

	return (
		<div className="grid gap-4">
			<ComponentAddBar onAdd={(component) => setComponents([...draft.components, component])} />
			{draft.components.length === 0 ? (
				<p className="rounded-2xl border border-white/8 bg-slate-950/40 px-4 py-5 text-sm font-semibold text-slate-500">
					Select a component to start building this tag.
				</p>
			) : (
				<ComponentList components={draft.components} onChange={setComponents} />
			)}
		</div>
	);
}

function ComponentAddBar({ onAdd, allowContainer = true }: { onAdd: (component: ComponentDraft) => void; allowContainer?: boolean }) {
	const options = componentPickerOptions.filter((option) => allowContainer || option.containerAllowed);
	const [kind, setKind] = useState<ComponentKind>(options[0]?.value ?? 'text');
	const selected = options.find((option) => option.value === kind) ?? options[0];

	return (
		<div className="flex flex-col gap-2 rounded-2xl border border-white/8 bg-slate-950/40 p-2 sm:flex-row">
			<label className="min-w-0 grow">
				<span className="sr-only">Component type</span>
				<select
					className="h-10 w-full rounded-xl border border-white/10 bg-slate-950 px-3 text-sm font-bold text-white outline-none transition focus:border-orange-300 focus:ring-2 focus:ring-orange-300/20"
					value={kind}
					onChange={(event) => setKind(event.target.value as ComponentKind)}
				>
					{options.map((option) => (
						<option key={option.value} value={option.value}>
							{option.label}
						</option>
					))}
				</select>
			</label>
			<button
				className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-white/8 px-4 text-sm font-black text-white transition hover:bg-white/12"
				type="button"
				onClick={() => onAdd(createComponentDraft(kind))}
			>
				{selected?.icon}
				Add component
			</button>
		</div>
	);
}

function ComponentList({
	components,
	onChange,
	nested = false
}: {
	components: ComponentDraft[];
	onChange: (components: ComponentDraft[]) => void;
	nested?: boolean;
}) {
	return (
		<div className={nested ? 'grid gap-2 border-l border-white/10 pl-3' : 'grid gap-3'}>
			{components.map((component, componentIndex) => (
				<ComponentEditorItem
					key={component.draftId}
					component={component}
					index={componentIndex}
					onChange={(nextComponent) => onChange(components.map((entry) => (entry.draftId === component.draftId ? nextComponent : entry)))}
					onRemove={() => onChange(components.filter((entry) => entry.draftId !== component.draftId))}
				/>
			))}
		</div>
	);
}

function ComponentEditorItem({
	component,
	index,
	onChange,
	onRemove
}: {
	component: ComponentDraft;
	index: number;
	onChange: (component: ComponentDraft) => void;
	onRemove: () => void;
}) {
	return (
		<div className="rounded-2xl border border-white/8 bg-slate-950/40 p-4">
			<div className="mb-3 flex items-center justify-between gap-3">
				<div className="min-w-0">
					<p className="truncate text-sm font-black text-white">
						{index + 1}. {componentKindLabel(component.kind)}
					</p>
					<p className="mt-0.5 text-xs font-semibold text-slate-500">{componentDescription(component)}</p>
				</div>
				<IconButton title="Remove component" onClick={onRemove} />
			</div>
			<ComponentFields component={component} onChange={onChange} />
		</div>
	);
}

function ComponentFields({ component, onChange }: { component: ComponentDraft; onChange: (component: ComponentDraft) => void }) {
	switch (component.kind) {
		case 'text':
			return <TextComponentEditor component={component} onChange={onChange} />;
		case 'container':
			return <ContainerEditor component={component} onChange={onChange} />;
		case 'section':
			return <SectionEditor component={component} onChange={onChange} />;
		case 'separator':
			return <SeparatorEditor component={component} onChange={onChange} />;
		case 'mediaGallery':
			return <MediaGalleryEditor component={component} onChange={onChange} />;
		case 'file':
			return <FileEditor component={component} onChange={onChange} />;
		case 'actionRow':
			return <ActionRowEditor component={component} onChange={onChange} />;
		case 'raw':
			return <RawJsonInput label="Component JSON" value={component.rawJson} onChange={(rawJson) => onChange({ ...component, rawJson })} />;
	}
}

function ComponentMetaFields({ component, onChange }: { component: BaseComponentDraft; onChange: (apiId: string) => void }) {
	return <TextInput label="Component ID" value={component.apiId} placeholder="Optional numeric ID" onChange={onChange} />;
}

function TextComponentEditor({ component, onChange }: { component: TextComponentDraft; onChange: (component: ComponentDraft) => void }) {
	return (
		<div className="grid gap-3">
			<ComponentMetaFields component={component} onChange={(apiId) => onChange({ ...component, apiId })} />
			<TextAreaInput label="Content" value={component.content} onChange={(content) => onChange({ ...component, content })} />
		</div>
	);
}

function ContainerEditor({ component, onChange }: { component: ContainerComponentDraft; onChange: (component: ComponentDraft) => void }) {
	return (
		<div className="grid gap-4">
			<div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_8rem_minmax(0,1fr)]">
				<ComponentMetaFields component={component} onChange={(apiId) => onChange({ ...component, apiId })} />
				<label className="grid gap-2">
					<span className="text-sm font-bold text-slate-200">Accent</span>
					<input
						className="h-12 w-full rounded-2xl border border-white/10 bg-slate-950 p-1 outline-none transition focus:border-orange-300 focus:ring-2 focus:ring-orange-300/20"
						type="color"
						value={component.accentColor}
						disabled={!component.useAccent}
						onChange={(event) => onChange({ ...component, useAccent: true, accentColor: event.target.value })}
					/>
				</label>
				<div className="flex h-12 items-end gap-4">
					<Checkbox label="Use accent" checked={component.useAccent} onChange={(useAccent) => onChange({ ...component, useAccent })} />
					<Checkbox label="Spoiler" checked={component.spoiler} onChange={(spoiler) => onChange({ ...component, spoiler })} />
				</div>
			</div>
			<ComponentAddBar allowContainer={false} onAdd={(child) => onChange({ ...component, children: [...component.children, child] })} />
			<ComponentList components={component.children} nested onChange={(children) => onChange({ ...component, children })} />
		</div>
	);
}

function SectionEditor({ component, onChange }: { component: SectionComponentDraft; onChange: (component: ComponentDraft) => void }) {
	function updateText(text: TextDisplayDraft, patch: Partial<TextDisplayDraft>) {
		onChange({ ...component, texts: component.texts.map((entry) => (entry.draftId === text.draftId ? { ...entry, ...patch } : entry)) });
	}

	return (
		<div className="grid gap-4">
			<ComponentMetaFields component={component} onChange={(apiId) => onChange({ ...component, apiId })} />
			<div className="grid gap-2 rounded-2xl border border-white/8 bg-black/10 p-3">
				<div className="flex items-center justify-between gap-3">
					<span className="text-sm font-bold text-slate-200">Text displays</span>
					<button
						className="inline-flex h-9 items-center justify-center gap-2 rounded-xl bg-white/8 px-3 text-xs font-black text-white transition hover:bg-white/12"
						type="button"
						onClick={() => onChange({ ...component, texts: [...component.texts, createTextDisplayDraft()] })}
					>
						<Plus aria-hidden className="size-3.5" />
						Add text
					</button>
				</div>
				{component.texts.map((text, textIndex) => (
					<div key={text.draftId} className="grid gap-2 rounded-xl border border-white/8 bg-slate-950/50 p-3">
						<div className="flex items-center justify-between gap-3">
							<span className="text-xs font-black text-slate-300">Text {textIndex + 1}</span>
							<IconButton
								title="Remove text"
								onClick={() => onChange({ ...component, texts: component.texts.filter((entry) => entry.draftId !== text.draftId) })}
							/>
						</div>
						<ComponentMetaFields component={text} onChange={(apiId) => updateText(text, { apiId })} />
						<TextAreaInput label="Content" value={text.content} onChange={(content) => updateText(text, { content })} />
					</div>
				))}
			</div>
			<SectionAccessoryEditor accessory={component.accessory} onChange={(accessory) => onChange({ ...component, accessory })} />
		</div>
	);
}

function SectionAccessoryEditor({ accessory, onChange }: { accessory: SectionAccessoryDraft; onChange: (accessory: SectionAccessoryDraft) => void }) {
	const accessoryType = accessory.kind === 'buttonAccessory' ? 'button' : accessory.kind === 'rawAccessory' ? 'raw' : 'thumbnail';
	return (
		<div className="grid gap-3 rounded-2xl border border-white/8 bg-black/10 p-3">
			<label className="grid gap-2">
				<span className="text-sm font-bold text-slate-200">Accessory</span>
				<select
					className="h-12 rounded-2xl border border-white/10 bg-slate-950 px-4 text-sm font-semibold text-white outline-none transition focus:border-orange-300 focus:ring-2 focus:ring-orange-300/20"
					value={accessoryType}
					onChange={(event) =>
						onChange(
							event.target.value === 'button'
								? createButtonAccessory()
								: event.target.value === 'raw'
									? createRawAccessory({})
									: createThumbnailAccessory()
						)
					}
				>
					<option value="thumbnail">Thumbnail</option>
					<option value="button">Button</option>
					<option value="raw">Raw accessory</option>
				</select>
			</label>
			{accessory.kind === 'thumbnail' ? <ThumbnailAccessoryEditor accessory={accessory} onChange={onChange} /> : null}
			{accessory.kind === 'buttonAccessory' ? (
				<ButtonEditor button={accessory.button} onChange={(button) => onChange({ ...accessory, button })} />
			) : null}
			{accessory.kind === 'rawAccessory' ? (
				<RawJsonInput label="Accessory JSON" value={accessory.rawJson} onChange={(rawJson) => onChange({ ...accessory, rawJson })} />
			) : null}
		</div>
	);
}

function ThumbnailAccessoryEditor({
	accessory,
	onChange
}: {
	accessory: ThumbnailAccessoryDraft;
	onChange: (accessory: SectionAccessoryDraft) => void;
}) {
	return (
		<div className="grid gap-3">
			<ComponentMetaFields component={accessory} onChange={(apiId) => onChange({ ...accessory, apiId })} />
			<TextInput label="Media URL" value={accessory.url} onChange={(url) => onChange({ ...accessory, url })} />
			<TextInput label="Description" value={accessory.description} onChange={(description) => onChange({ ...accessory, description })} />
			<Checkbox label="Spoiler" checked={accessory.spoiler} onChange={(spoiler) => onChange({ ...accessory, spoiler })} />
		</div>
	);
}

function SeparatorEditor({ component, onChange }: { component: SeparatorComponentDraft; onChange: (component: ComponentDraft) => void }) {
	return (
		<div className="grid gap-3 md:grid-cols-3">
			<ComponentMetaFields component={component} onChange={(apiId) => onChange({ ...component, apiId })} />
			<label className="grid gap-2">
				<span className="text-sm font-bold text-slate-200">Spacing</span>
				<select
					className="h-12 rounded-2xl border border-white/10 bg-slate-950 px-4 text-sm font-semibold text-white outline-none transition focus:border-orange-300 focus:ring-2 focus:ring-orange-300/20"
					value={component.spacing}
					onChange={(event) => onChange({ ...component, spacing: event.target.value as SeparatorComponentDraft['spacing'] })}
				>
					{separatorSpacing.map((spacing) => (
						<option key={spacing.value} value={spacing.value}>
							{spacing.label}
						</option>
					))}
				</select>
			</label>
			<div className="flex h-12 items-end">
				<Checkbox label="Show divider" checked={component.divider} onChange={(divider) => onChange({ ...component, divider })} />
			</div>
		</div>
	);
}

function MediaGalleryEditor({ component, onChange }: { component: MediaGalleryComponentDraft; onChange: (component: ComponentDraft) => void }) {
	return (
		<div className="grid gap-3">
			<ComponentMetaFields component={component} onChange={(apiId) => onChange({ ...component, apiId })} />
			<div className="flex justify-end">
				<button
					className="inline-flex h-9 items-center justify-center gap-2 rounded-xl bg-white/8 px-3 text-xs font-black text-white transition hover:bg-white/12"
					type="button"
					onClick={() => onChange({ ...component, items: [...component.items, createMediaGalleryItem()] })}
				>
					<Plus aria-hidden className="size-3.5" />
					Add item
				</button>
			</div>
			{component.items.map((item, itemIndex) => (
				<div key={item.draftId} className="grid gap-3 rounded-2xl border border-white/8 bg-black/10 p-3">
					<div className="flex items-center justify-between gap-3">
						<span className="text-sm font-black text-white">Media {itemIndex + 1}</span>
						<IconButton
							title="Remove media"
							onClick={() => onChange({ ...component, items: component.items.filter((entry) => entry.draftId !== item.draftId) })}
						/>
					</div>
					<TextInput
						label="Media URL"
						value={item.url}
						onChange={(url) => onChange({ ...component, items: updateByDraftId(component.items, item.draftId, { url }) })}
					/>
					<TextInput
						label="Description"
						value={item.description}
						onChange={(description) => onChange({ ...component, items: updateByDraftId(component.items, item.draftId, { description }) })}
					/>
					<Checkbox
						label="Spoiler"
						checked={item.spoiler}
						onChange={(spoiler) => onChange({ ...component, items: updateByDraftId(component.items, item.draftId, { spoiler }) })}
					/>
				</div>
			))}
		</div>
	);
}

function FileEditor({ component, onChange }: { component: FileComponentDraft; onChange: (component: ComponentDraft) => void }) {
	return (
		<div className="grid gap-3">
			<ComponentMetaFields component={component} onChange={(apiId) => onChange({ ...component, apiId })} />
			<TextInput label="File URL" value={component.url} onChange={(url) => onChange({ ...component, url })} />
		</div>
	);
}

function ActionRowEditor({ component, onChange }: { component: ActionRowComponentDraft; onChange: (component: ComponentDraft) => void }) {
	const [nextChild, setNextChild] = useState<'button' | 'stringSelect' | 'userSelect' | 'roleSelect' | 'mentionableSelect' | 'channelSelect'>(
		'button'
	);

	function addChild() {
		const child = nextChild === 'button' ? createButtonDraft() : createSelectDraft(selectTypeForKind(nextChild));
		onChange({ ...component, children: [...component.children, child] });
	}

	return (
		<div className="grid gap-3">
			<ComponentMetaFields component={component} onChange={(apiId) => onChange({ ...component, apiId })} />
			<div className="flex flex-col gap-2 sm:flex-row">
				<select
					className="h-10 min-w-0 grow rounded-xl border border-white/10 bg-slate-950 px-3 text-sm font-bold text-white outline-none transition focus:border-orange-300 focus:ring-2 focus:ring-orange-300/20"
					value={nextChild}
					onChange={(event) => setNextChild(event.target.value as typeof nextChild)}
				>
					<option value="button">Button</option>
					<option value="stringSelect">String select</option>
					<option value="userSelect">User select</option>
					<option value="roleSelect">Role select</option>
					<option value="mentionableSelect">Mentionable select</option>
					<option value="channelSelect">Channel select</option>
				</select>
				<button
					className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-white/8 px-4 text-sm font-black text-white transition hover:bg-white/12"
					type="button"
					onClick={addChild}
				>
					<Plus aria-hidden className="size-4" />
					Add to row
				</button>
			</div>
			{component.children.map((child, childIndex) => (
				<div key={child.draftId} className="grid gap-3 rounded-2xl border border-white/8 bg-black/10 p-3">
					<div className="flex items-center justify-between gap-3">
						<span className="text-sm font-black text-white">{actionRowChildLabel(child, childIndex)}</span>
						<IconButton
							title="Remove row item"
							onClick={() =>
								onChange({ ...component, children: component.children.filter((entry) => entry.draftId !== child.draftId) })
							}
						/>
					</div>
					{child.kind === 'button' ? (
						<ButtonEditor
							button={child}
							onChange={(button) => onChange({ ...component, children: replaceActionRowChild(component.children, button) })}
						/>
					) : null}
					{child.kind === 'select' ? (
						<SelectMenuEditor
							select={child}
							onChange={(select) => onChange({ ...component, children: replaceActionRowChild(component.children, select) })}
						/>
					) : null}
					{child.kind === 'rawActionChild' ? (
						<RawJsonInput
							label="Action row child JSON"
							value={child.rawJson}
							onChange={(rawJson) =>
								onChange({ ...component, children: replaceActionRowChild(component.children, { ...child, rawJson }) })
							}
						/>
					) : null}
				</div>
			))}
		</div>
	);
}

function ButtonEditor({ button, onChange }: { button: ButtonDraft; onChange: (button: ButtonDraft) => void }) {
	return (
		<div className="grid gap-3">
			<div className="grid gap-3 md:grid-cols-2">
				<TextInput label="Label" value={button.label} disabled={button.style === 6} onChange={(label) => onChange({ ...button, label })} />
				<label className="grid gap-2">
					<span className="text-sm font-bold text-slate-200">Style</span>
					<select
						className="h-12 rounded-2xl border border-white/10 bg-slate-950 px-4 text-sm font-semibold text-white outline-none transition focus:border-orange-300 focus:ring-2 focus:ring-orange-300/20"
						value={button.style}
						onChange={(event) => onChange({ ...button, style: Number(event.target.value) })}
					>
						{buttonStyles.map((style) => (
							<option key={style.value} value={style.value}>
								{style.label}
							</option>
						))}
					</select>
				</label>
			</div>
			{button.style === 5 ? <TextInput label="URL" value={button.url} onChange={(url) => onChange({ ...button, url })} /> : null}
			{button.style === 6 ? <TextInput label="SKU ID" value={button.skuId} onChange={(skuId) => onChange({ ...button, skuId })} /> : null}
			{button.style !== 5 && button.style !== 6 ? (
				<TextInput label="Custom ID" value={button.customId} onChange={(customId) => onChange({ ...button, customId })} />
			) : null}
			<div className="grid gap-3 md:grid-cols-3">
				<TextInput label="Emoji name" value={button.emojiName} onChange={(emojiName) => onChange({ ...button, emojiName })} />
				<TextInput label="Emoji ID" value={button.emojiId} onChange={(emojiId) => onChange({ ...button, emojiId })} />
				<div className="flex h-12 items-end gap-4">
					<Checkbox label="Animated" checked={button.emojiAnimated} onChange={(emojiAnimated) => onChange({ ...button, emojiAnimated })} />
					<Checkbox label="Disabled" checked={button.disabled} onChange={(disabled) => onChange({ ...button, disabled })} />
				</div>
			</div>
		</div>
	);
}

function SelectMenuEditor({ select, onChange }: { select: SelectMenuDraft; onChange: (select: SelectMenuDraft) => void }) {
	return (
		<div className="grid gap-3">
			<div className="grid gap-3 md:grid-cols-2">
				<label className="grid gap-2">
					<span className="text-sm font-bold text-slate-200">Select type</span>
					<select
						className="h-12 rounded-2xl border border-white/10 bg-slate-950 px-4 text-sm font-semibold text-white outline-none transition focus:border-orange-300 focus:ring-2 focus:ring-orange-300/20"
						value={select.selectType}
						onChange={(event) => onChange({ ...select, selectType: Number(event.target.value) as SelectMenuType })}
					>
						{selectTypes.map((type) => (
							<option key={type.value} value={type.value}>
								{type.label}
							</option>
						))}
					</select>
				</label>
				<TextInput label="Custom ID" value={select.customId} onChange={(customId) => onChange({ ...select, customId })} />
			</div>
			<TextInput label="Placeholder" value={select.placeholder} onChange={(placeholder) => onChange({ ...select, placeholder })} />
			<div className="grid gap-3 md:grid-cols-3">
				<TextInput
					label="Minimum values"
					type="number"
					value={select.minValues}
					onChange={(minValues) => onChange({ ...select, minValues })}
				/>
				<TextInput
					label="Maximum values"
					type="number"
					value={select.maxValues}
					onChange={(maxValues) => onChange({ ...select, maxValues })}
				/>
				<div className="flex h-12 items-end">
					<Checkbox label="Disabled" checked={select.disabled} onChange={(disabled) => onChange({ ...select, disabled })} />
				</div>
			</div>
			{select.selectType === componentTypes.stringSelect ? (
				<StringSelectOptionsEditor select={select} onChange={onChange} />
			) : (
				<AutoSelectDefaultsEditor select={select} onChange={onChange} />
			)}
			{select.selectType === componentTypes.channelSelect ? (
				<TextInput
					label="Channel types"
					value={select.channelTypes}
					placeholder="0, 2, 4"
					onChange={(channelTypes) => onChange({ ...select, channelTypes })}
				/>
			) : null}
		</div>
	);
}

function StringSelectOptionsEditor({ select, onChange }: { select: SelectMenuDraft; onChange: (select: SelectMenuDraft) => void }) {
	return (
		<div className="grid gap-2 rounded-2xl border border-white/8 bg-slate-950/40 p-3">
			<div className="flex items-center justify-between gap-3">
				<span className="text-sm font-bold text-slate-200">Options</span>
				<button
					className="inline-flex h-9 items-center justify-center gap-2 rounded-xl bg-white/8 px-3 text-xs font-black text-white transition hover:bg-white/12"
					type="button"
					onClick={() => onChange({ ...select, options: [...select.options, createSelectOption()] })}
				>
					<Plus aria-hidden className="size-3.5" />
					Add option
				</button>
			</div>
			{select.options.map((option, optionIndex) => (
				<div key={option.draftId} className="grid gap-3 rounded-xl border border-white/8 bg-black/10 p-3">
					<div className="flex items-center justify-between gap-3">
						<span className="text-xs font-black text-slate-300">Option {optionIndex + 1}</span>
						<IconButton
							title="Remove option"
							onClick={() => onChange({ ...select, options: select.options.filter((entry) => entry.draftId !== option.draftId) })}
						/>
					</div>
					<div className="grid gap-3 md:grid-cols-2">
						<TextInput
							label="Label"
							value={option.label}
							onChange={(label) => onChange({ ...select, options: updateByDraftId(select.options, option.draftId, { label }) })}
						/>
						<TextInput
							label="Value"
							value={option.value}
							onChange={(value) => onChange({ ...select, options: updateByDraftId(select.options, option.draftId, { value }) })}
						/>
					</div>
					<TextInput
						label="Description"
						value={option.description}
						onChange={(description) => onChange({ ...select, options: updateByDraftId(select.options, option.draftId, { description }) })}
					/>
					<div className="grid gap-3 md:grid-cols-3">
						<TextInput
							label="Emoji name"
							value={option.emojiName}
							onChange={(emojiName) => onChange({ ...select, options: updateByDraftId(select.options, option.draftId, { emojiName }) })}
						/>
						<TextInput
							label="Emoji ID"
							value={option.emojiId}
							onChange={(emojiId) => onChange({ ...select, options: updateByDraftId(select.options, option.draftId, { emojiId }) })}
						/>
						<div className="flex h-12 items-end gap-4">
							<Checkbox
								label="Animated"
								checked={option.emojiAnimated}
								onChange={(emojiAnimated) =>
									onChange({ ...select, options: updateByDraftId(select.options, option.draftId, { emojiAnimated }) })
								}
							/>
							<Checkbox
								label="Default"
								checked={option.default}
								onChange={(isDefault) =>
									onChange({ ...select, options: updateByDraftId(select.options, option.draftId, { default: isDefault }) })
								}
							/>
						</div>
					</div>
				</div>
			))}
		</div>
	);
}

function AutoSelectDefaultsEditor({ select, onChange }: { select: SelectMenuDraft; onChange: (select: SelectMenuDraft) => void }) {
	return (
		<div className="grid gap-2 rounded-2xl border border-white/8 bg-slate-950/40 p-3">
			<div className="flex items-center justify-between gap-3">
				<span className="text-sm font-bold text-slate-200">Default values</span>
				<button
					className="inline-flex h-9 items-center justify-center gap-2 rounded-xl bg-white/8 px-3 text-xs font-black text-white transition hover:bg-white/12"
					type="button"
					onClick={() => onChange({ ...select, defaultValues: [...select.defaultValues, createSelectDefaultValue(select.selectType)] })}
				>
					<Plus aria-hidden className="size-3.5" />
					Add default
				</button>
			</div>
			{select.defaultValues.map((defaultValue, valueIndex) => (
				<div
					key={defaultValue.draftId}
					className="grid gap-3 rounded-xl border border-white/8 bg-black/10 p-3 md:grid-cols-[minmax(0,1fr)_minmax(0,12rem)_auto] md:items-end"
				>
					<TextInput
						label={`Default ${valueIndex + 1} ID`}
						value={defaultValue.id}
						onChange={(id) => onChange({ ...select, defaultValues: updateByDraftId(select.defaultValues, defaultValue.draftId, { id }) })}
					/>
					<label className="grid gap-2">
						<span className="text-sm font-bold text-slate-200">Type</span>
						<select
							className="h-12 rounded-2xl border border-white/10 bg-slate-950 px-4 text-sm font-semibold text-white outline-none transition focus:border-orange-300 focus:ring-2 focus:ring-orange-300/20"
							value={defaultValue.type}
							onChange={(event) =>
								onChange({
									...select,
									defaultValues: updateByDraftId(select.defaultValues, defaultValue.draftId, {
										type: event.target.value as SelectDefaultValueDraft['type']
									})
								})
							}
						>
							<option value="user">User</option>
							<option value="role">Role</option>
							<option value="channel">Channel</option>
						</select>
					</label>
					<IconButton
						title="Remove default value"
						onClick={() =>
							onChange({ ...select, defaultValues: select.defaultValues.filter((entry) => entry.draftId !== defaultValue.draftId) })
						}
					/>
				</div>
			))}
		</div>
	);
}

function TextInput({
	label,
	value,
	onChange,
	placeholder,
	type = 'text',
	disabled = false
}: {
	label: string;
	value: string;
	onChange: (value: string) => void;
	placeholder?: string;
	type?: string;
	disabled?: boolean;
}) {
	return (
		<label className="grid gap-2">
			<span className="text-sm font-bold text-slate-200">{label}</span>
			<input
				className="h-12 rounded-2xl border border-white/10 bg-slate-950 px-4 text-sm font-semibold text-white outline-none transition placeholder:text-slate-600 focus:border-orange-300 focus:ring-2 focus:ring-orange-300/20 disabled:cursor-not-allowed disabled:opacity-50"
				value={value}
				type={type}
				disabled={disabled}
				placeholder={placeholder}
				onChange={(event) => onChange(event.target.value)}
			/>
		</label>
	);
}

function TextAreaInput({
	label,
	value,
	onChange,
	placeholder
}: {
	label: string;
	value: string;
	onChange: (value: string) => void;
	placeholder?: string;
}) {
	return (
		<label className="grid gap-2">
			<span className="text-sm font-bold text-slate-200">{label}</span>
			<textarea
				className="min-h-28 rounded-2xl border border-white/10 bg-slate-950 p-4 text-sm font-semibold leading-6 text-white outline-none transition placeholder:text-slate-600 focus:border-orange-300 focus:ring-2 focus:ring-orange-300/20"
				value={value}
				placeholder={placeholder}
				onChange={(event) => onChange(event.target.value)}
			/>
		</label>
	);
}

function RawJsonInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
	return (
		<label className="grid gap-2">
			<span className="text-sm font-bold text-slate-200">{label}</span>
			<textarea
				className="min-h-40 rounded-2xl border border-white/10 bg-slate-950 p-4 font-mono text-xs leading-5 text-white outline-none transition placeholder:text-slate-600 focus:border-orange-300 focus:ring-2 focus:ring-orange-300/20"
				value={value}
				onChange={(event) => onChange(event.target.value)}
			/>
		</label>
	);
}

function Checkbox({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
	return (
		<label className="flex items-center gap-2 text-sm font-bold text-slate-200">
			<input
				className="size-5 rounded border-white/10 bg-slate-950 accent-orange-300"
				type="checkbox"
				checked={checked}
				onChange={(event) => onChange(event.target.checked)}
			/>
			{label}
		</label>
	);
}

function IconButton({ title, onClick }: { title: string; onClick: () => void }) {
	return (
		<button
			className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl text-slate-400 transition hover:bg-red-300/10 hover:text-red-100"
			type="button"
			title={title}
			onClick={onClick}
		>
			<Trash2 aria-hidden className="size-4" />
		</button>
	);
}

function SupportTagPreview({ data, error }: { data: SupportTagMessageData | null; error: string | null }) {
	if (error) return <div className="rounded-2xl border border-red-300/20 bg-red-300/10 p-4 text-sm font-semibold text-red-100">{error}</div>;
	if (!data) return null;

	const isComponentsV2 = Boolean((data.flags ?? 0) & componentsV2Flag);
	return (
		<div className="rounded-2xl bg-[#313338] p-4 text-[#dbdee1] shadow-inner">
			<div className="flex gap-3">
				<div className="grid size-10 shrink-0 place-items-center rounded-full bg-[#5865f2] text-sm font-black text-white">J</div>
				<div className="min-w-0 grow">
					<div className="flex min-w-0 items-center gap-2">
						<span className="truncate text-sm font-bold text-white">Jasper</span>
						<span className="rounded bg-[#5865f2] px-1.5 py-0.5 text-[0.65rem] font-black text-white">APP</span>
						<span className="text-xs font-semibold text-[#949ba4]">now</span>
					</div>
					{isComponentsV2 ? (
						<div className="mt-2 grid max-w-[520px] gap-2">
							{(data.components ?? []).map((component, componentIndex) => renderComponentPreview(component, componentIndex))}
						</div>
					) : (
						<StandardPreview data={data} />
					)}
				</div>
			</div>
		</div>
	);
}

function StandardPreview({ data }: { data: SupportTagMessageData }) {
	return (
		<>
			{data.content ? <MarkdownPreview text={data.content} className="mt-1 text-sm leading-5 text-[#dbdee1]" /> : null}
			<div className="mt-2 grid gap-2">
				{(data.embeds ?? []).map((embed, embedIndex) => (
					<PreviewEmbed key={`preview-embed-${embedIndex}`} embed={embed} />
				))}
			</div>
		</>
	);
}

function PreviewEmbed({ embed }: { embed: SupportTagEmbed }) {
	const accent = embed.color != null ? numberToHex(embed.color) : '#2f80ed';
	const footerParts = [embed.footer?.text, embed.timestamp ? formatPreviewTimestamp(embed.timestamp) : null].filter(Boolean).join(' - ');
	return (
		<div className="max-w-[520px] rounded border border-l-4 border-[#434349] bg-[#2b2d31] p-3" style={{ borderLeftColor: accent }}>
			{embed.author?.name ? (
				<div className="mb-2 flex items-center gap-2 text-xs font-semibold text-white">
					{embed.author.icon_url ? <img alt="" className="size-5 rounded-full object-cover" src={embed.author.icon_url} /> : null}
					{embed.author.url ? (
						<a className="hover:underline" href={embed.author.url} target="_blank" rel="noreferrer">
							{embed.author.name}
						</a>
					) : (
						<span>{embed.author.name}</span>
					)}
				</div>
			) : null}
			{embed.title ? (
				embed.url ? (
					<a className="text-sm font-bold text-[#00a8fc] hover:underline" href={embed.url} target="_blank" rel="noreferrer">
						{embed.title}
					</a>
				) : (
					<MarkdownPreview text={embed.title} className="text-sm font-bold text-white" />
				)
			) : null}
			{embed.description ? <MarkdownPreview text={embed.description} className="mt-2 text-sm leading-5 text-[#dbdee1]" /> : null}
			{embed.fields?.length ? <EmbedFieldsPreview fields={embed.fields} /> : null}
			{embed.image?.url ? <img alt="" className="mt-3 max-h-80 rounded object-contain" src={embed.image.url} /> : null}
			{embed.thumbnail?.url ? <img alt="" className="mt-3 max-h-28 rounded object-contain" src={embed.thumbnail.url} /> : null}
			{footerParts ? (
				<div className="mt-3 flex items-center gap-2 text-xs text-[#b5bac1]">
					{embed.footer?.icon_url ? <img alt="" className="size-5 rounded-full object-cover" src={embed.footer.icon_url} /> : null}
					<span>{footerParts}</span>
				</div>
			) : null}
		</div>
	);
}

function EmbedFieldsPreview({ fields }: { fields: NonNullable<SupportTagEmbed['fields']> }) {
	return (
		<div className="mt-3 grid gap-2 sm:grid-cols-2">
			{fields.map((field, fieldIndex) => (
				<div key={`preview-field-${fieldIndex}`} className={field.inline ? '' : 'sm:col-span-2'}>
					<MarkdownPreview text={field.name} className="text-xs font-bold text-white" />
					<MarkdownPreview text={field.value} className="text-xs leading-5 text-[#dbdee1]" />
				</div>
			))}
		</div>
	);
}

function MarkdownPreview({ text, className }: { text: string; className?: string }) {
	const blocks = splitCodeBlocks(replacePreviewVariables(text));
	return (
		<div className={`break-words ${className ?? ''}`}>
			{blocks.map((block, blockIndex) =>
				block.type === 'code' ? (
					<pre
						key={`code-${blockIndex}`}
						className="my-1 overflow-auto rounded bg-[#1e1f22] p-2 font-mono text-xs leading-5 text-[#dbdee1]"
					>
						<code>{block.content}</code>
					</pre>
				) : (
					<MarkdownLines key={`text-${blockIndex}`} text={block.content} />
				)
			)}
		</div>
	);
}

function MarkdownLines({ text }: { text: string }) {
	const lines = text.split('\n');
	return (
		<>
			{lines.map((line, lineIndex) => {
				if (!line.trim()) return <div key={`line-${lineIndex}`} className="h-4" />;
				if (line.startsWith('# '))
					return (
						<div key={`line-${lineIndex}`} className="text-base font-bold leading-6 text-white">
							{parseInlineMarkdown(line.slice(2))}
						</div>
					);
				if (line.startsWith('## '))
					return (
						<div key={`line-${lineIndex}`} className="text-sm font-bold leading-5 text-white">
							{parseInlineMarkdown(line.slice(3))}
						</div>
					);
				if (line.startsWith('- '))
					return (
						<div key={`line-${lineIndex}`} className="flex gap-2">
							<span className="text-[#b5bac1]">-</span>
							<span>{parseInlineMarkdown(line.slice(2))}</span>
						</div>
					);
				return (
					<div key={`line-${lineIndex}`} className="whitespace-pre-wrap">
						{parseInlineMarkdown(line)}
					</div>
				);
			})}
		</>
	);
}

function renderComponentPreview(component: unknown, componentIndex: number): React.ReactNode {
	const record = asRecord(component);
	if (!record) return null;

	switch (record.type) {
		case componentTypes.container: {
			const accent = typeof record.accent_color === 'number' ? numberToHex(record.accent_color) : '#434349';
			const children = Array.isArray(record.components) ? record.components : [];
			return (
				<div
					key={`preview-component-${componentIndex}`}
					className="overflow-hidden rounded-lg border border-l-4 border-[#434349] bg-[#2b2d31] p-4"
					style={{ borderLeftColor: accent }}
				>
					<div className="grid gap-2">{children.map((child, childIndex) => renderComponentPreview(child, childIndex))}</div>
				</div>
			);
		}
		case componentTypes.textDisplay:
			return typeof record.content === 'string' ? (
				<MarkdownPreview key={`preview-component-${componentIndex}`} text={record.content} className="text-sm leading-5 text-[#dbdee1]" />
			) : null;
		case componentTypes.section:
			return <SectionPreview key={`preview-component-${componentIndex}`} record={record} />;
		case componentTypes.thumbnail: {
			const mediaUrl = stringValue(asRecord(record.media)?.url);
			return mediaUrl ? (
				<img key={`preview-component-${componentIndex}`} alt="" className="max-h-28 rounded object-contain" src={mediaUrl} />
			) : null;
		}
		case componentTypes.mediaGallery: {
			const items = Array.isArray(record.items) ? record.items : [];
			return (
				<div key={`preview-component-${componentIndex}`} className="grid gap-2">
					{items.map((item, itemIndex) => {
						const itemRecord = asRecord(item);
						const mediaUrl = stringValue(asRecord(itemRecord?.media)?.url);
						return mediaUrl ? (
							<img key={`preview-media-${itemIndex}`} alt="" className="max-h-80 rounded object-contain" src={mediaUrl} />
						) : null;
					})}
				</div>
			);
		}
		case componentTypes.separator:
			return record.divider === false ? (
				<div key={`preview-component-${componentIndex}`} className="h-2" />
			) : (
				<hr key={`preview-component-${componentIndex}`} className="border-[#434349]" />
			);
		case componentTypes.actionRow:
			return <ActionRowPreview key={`preview-component-${componentIndex}`} record={record} />;
		case componentTypes.file: {
			const fileUrl = stringValue(asRecord(record.file)?.url);
			return fileUrl ? (
				<div
					key={`preview-component-${componentIndex}`}
					className="rounded-lg border border-[#434349] bg-[#1e1f22] px-3 py-2 text-xs text-[#b5bac1]"
				>
					{fileUrl}
				</div>
			) : null;
		}
		default:
			return (
				<pre key={`preview-component-${componentIndex}`} className="overflow-auto rounded-lg bg-[#1e1f22] p-3 text-xs text-[#b5bac1]">
					{JSON.stringify(component, null, 2)}
				</pre>
			);
	}
}

function SectionPreview({ record }: { record: Record<string, unknown> }) {
	const children = Array.isArray(record.components) ? record.components : [];
	return (
		<div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
			<div className="grid gap-2">{children.map((child, childIndex) => renderComponentPreview(child, childIndex))}</div>
			{record.accessory ? <div className="self-start">{renderComponentPreview(record.accessory, 0)}</div> : null}
		</div>
	);
}

function ActionRowPreview({ record }: { record: Record<string, unknown> }) {
	const children = Array.isArray(record.components) ? record.components : [];
	return (
		<div className="flex flex-wrap gap-2">
			{children.map((child, childIndex) => {
				const childRecord = asRecord(child);
				if (!childRecord) return null;
				if (childRecord.type === componentTypes.button)
					return (
						<button key={`preview-button-${childIndex}`} className={buttonPreviewClassName(childRecord.style)} type="button">
							{typeof childRecord.label === 'string' ? childRecord.label : childRecord.style === 6 ? 'Premium' : 'Button'}
							{childRecord.style === 5 ? <LinkIcon aria-hidden className="ml-1.5 inline size-3.5" /> : null}
						</button>
					);
				if (isSelectType(childRecord.type))
					return (
						<div
							key={`preview-select-${childIndex}`}
							className="inline-flex h-10 min-w-48 items-center justify-between rounded border border-[#434349] bg-[#1e1f22] px-3 text-sm text-[#b5bac1]"
						>
							<span>
								{typeof childRecord.placeholder === 'string' && childRecord.placeholder
									? childRecord.placeholder
									: selectTypeLabel(childRecord.type as SelectMenuType)}
							</span>
							<ListChecks aria-hidden className="size-4" />
						</div>
					);
				return null;
			})}
		</div>
	);
}

function emptyDraft(): TagDraft {
	return { name: '', mode: 'componentsV2', content: '', embeds: [], components: [] };
}

function tagToDraft(tag: SupportTag | null): TagDraft {
	if (!tag) return emptyDraft();
	const messageData = tag.messageData;
	const isComponentsV2 = Boolean((messageData.flags ?? 0) & componentsV2Flag);
	return {
		name: tag.name,
		mode: isComponentsV2 ? 'componentsV2' : 'standard',
		content: messageData.content ?? '',
		embeds: (messageData.embeds ?? []).map(embedToDraft),
		components: componentsToDrafts(messageData.components ?? [])
	};
}

function buildMessageData(draft: TagDraft): SupportTagMessageData {
	if (!draft.name.trim()) throw new Error('Tag name is required.');
	if (draft.mode === 'componentsV2') {
		const components = draft.components
			.map(componentDraftToPayload)
			.filter((component): component is Record<string, unknown> => Boolean(component));
		if (components.length === 0) throw new Error('Components V2 tags need at least one configured component.');
		return { version: 1, flags: componentsV2Flag, components, allowedMentions: { parse: [] } };
	}

	const embeds = draft.embeds.map(draftToEmbed).filter((embed): embed is SupportTagEmbed => Boolean(embed));
	const content = draft.content.trim() ? draft.content : undefined;
	if (!content && embeds.length === 0) throw new Error('Standard tags need content or at least one embed.');
	return { version: 1, content, embeds: embeds.length ? embeds : undefined, allowedMentions: { parse: [] } };
}

function emptyEmbedDraft(): EmbedDraft {
	return {
		title: '',
		url: '',
		description: '',
		useColor: false,
		color: '#2f80ed',
		timestamp: '',
		authorName: '',
		authorUrl: '',
		authorIconUrl: '',
		imageUrl: '',
		thumbnailUrl: '',
		footer: '',
		footerIconUrl: '',
		fields: []
	};
}

function emptyFieldDraft(): FieldDraft {
	return { draftId: createDraftId(), name: '', value: '', inline: false };
}

function embedToDraft(embed: SupportTagEmbed): EmbedDraft {
	return {
		title: embed.title ?? '',
		url: embed.url ?? '',
		description: embed.description ?? '',
		useColor: embed.color != null,
		color: embed.color != null ? numberToHex(embed.color) : '#2f80ed',
		timestamp: toDateTimeLocal(embed.timestamp),
		authorName: embed.author?.name ?? '',
		authorUrl: embed.author?.url ?? '',
		authorIconUrl: embed.author?.icon_url ?? '',
		imageUrl: embed.image?.url ?? '',
		thumbnailUrl: embed.thumbnail?.url ?? '',
		footer: embed.footer?.text ?? '',
		footerIconUrl: embed.footer?.icon_url ?? '',
		fields: (embed.fields ?? []).map((field) => ({
			draftId: createDraftId(),
			name: field.name,
			value: field.value,
			inline: field.inline ?? false
		}))
	};
}

function draftToEmbed(embed: EmbedDraft): SupportTagEmbed | null {
	const fields = embed.fields
		.map((field) => ({ name: field.name.trim(), value: field.value.trim(), inline: field.inline || undefined }))
		.filter((field) => field.name && field.value);
	const output: SupportTagEmbed = stripUndefined({
		title: optionalString(embed.title),
		url: optionalString(embed.url),
		description: optionalString(embed.description),
		color: embed.useColor ? hexToNumber(embed.color) : undefined,
		timestamp: embed.timestamp ? new Date(embed.timestamp).toISOString() : undefined,
		author: embed.authorName.trim()
			? stripUndefined({ name: embed.authorName.trim(), url: optionalString(embed.authorUrl), icon_url: optionalString(embed.authorIconUrl) })
			: undefined,
		image: optionalString(embed.imageUrl) ? { url: embed.imageUrl.trim() } : undefined,
		thumbnail: optionalString(embed.thumbnailUrl) ? { url: embed.thumbnailUrl.trim() } : undefined,
		footer: embed.footer.trim() ? stripUndefined({ text: embed.footer.trim(), icon_url: optionalString(embed.footerIconUrl) }) : undefined,
		fields: fields.length ? fields : undefined
	});

	return Object.keys(output).length ? output : null;
}

function updateField(embed: EmbedDraft, fieldIndex: number, patch: Partial<FieldDraft>): EmbedDraft {
	return { ...embed, fields: embed.fields.map((field, currentIndex) => (currentIndex === fieldIndex ? { ...field, ...patch } : field)) };
}

function componentsToDrafts(components: unknown[]): ComponentDraft[] {
	return components.map(componentToDraft);
}

function componentToDraft(component: unknown): ComponentDraft {
	const record = asRecord(component);
	if (!record) return createRawComponent(component);
	const apiId = componentApiId(record);
	switch (record.type) {
		case componentTypes.textDisplay:
			return createTextComponent({ apiId, content: stringValue(record.content) });
		case componentTypes.container:
			return {
				draftId: createDraftId(),
				apiId,
				kind: 'container',
				useAccent: typeof record.accent_color === 'number',
				accentColor: typeof record.accent_color === 'number' ? numberToHex(record.accent_color) : '#2f80ed',
				spoiler: record.spoiler === true,
				children: componentsToDrafts(Array.isArray(record.components) ? record.components : [])
			};
		case componentTypes.section:
			return {
				draftId: createDraftId(),
				apiId,
				kind: 'section',
				texts: sectionTextsToDrafts(record.components),
				accessory: accessoryToDraft(record.accessory)
			};
		case componentTypes.separator:
			return {
				draftId: createDraftId(),
				apiId,
				kind: 'separator',
				divider: record.divider !== false,
				spacing: record.spacing === 1 || record.spacing === 2 ? (String(record.spacing) as SeparatorComponentDraft['spacing']) : ''
			};
		case componentTypes.mediaGallery:
			return {
				draftId: createDraftId(),
				apiId,
				kind: 'mediaGallery',
				items: Array.isArray(record.items) ? record.items.map(mediaItemToDraft) : []
			};
		case componentTypes.file:
			return { draftId: createDraftId(), apiId, kind: 'file', url: stringValue(asRecord(record.file)?.url) };
		case componentTypes.actionRow:
			return {
				draftId: createDraftId(),
				apiId,
				kind: 'actionRow',
				children: Array.isArray(record.components) ? record.components.map(actionRowChildToDraft) : []
			};
		default:
			return createRawComponent(component);
	}
}

function createComponentDraft(kind: ComponentKind): ComponentDraft {
	if (kind === 'text') return createTextComponent();
	if (kind === 'container') return createContainerComponent();
	if (kind === 'section') return createSectionComponent();
	if (kind === 'separator') return createSeparatorComponent();
	if (kind === 'mediaGallery') return createMediaGalleryComponent();
	if (kind === 'file') return createFileComponent();
	if (kind === 'actionRow') return createActionRowComponent();
	return createRawComponent({});
}

function componentDraftToPayload(component: ComponentDraft): Record<string, unknown> | null {
	switch (component.kind) {
		case 'text':
			return component.content.trim() ? withApiId(component, { type: componentTypes.textDisplay, content: component.content }) : null;
		case 'container': {
			const children = component.children.map(componentDraftToPayload).filter((child): child is Record<string, unknown> => Boolean(child));
			return children.length
				? withApiId(component, {
					type: componentTypes.container,
					accent_color: component.useAccent ? hexToNumber(component.accentColor) : null,
					spoiler: component.spoiler || undefined,
					components: children
				})
				: null;
		}
		case 'section': {
			const texts = component.texts.map(textDisplayToPayload).filter((text): text is Record<string, unknown> => Boolean(text));
			const accessory = accessoryDraftToPayload(component.accessory);
			return texts.length && accessory ? withApiId(component, { type: componentTypes.section, components: texts, accessory }) : null;
		}
		case 'separator':
			return withApiId(component, {
				type: componentTypes.separator,
				divider: component.divider,
				spacing: parseOptionalInteger(component.spacing)
			});
		case 'mediaGallery': {
			const items = component.items.map(mediaItemDraftToPayload).filter((item): item is Record<string, unknown> => Boolean(item));
			return items.length ? withApiId(component, { type: componentTypes.mediaGallery, items }) : null;
		}
		case 'file':
			return component.url.trim() ? withApiId(component, { type: componentTypes.file, file: { url: component.url.trim() } }) : null;
		case 'actionRow': {
			const children = component.children.map(actionRowChildToPayload).filter((child): child is Record<string, unknown> => Boolean(child));
			return children.length ? { type: componentTypes.actionRow, components: children.slice(0, 5) } : null;
		}
		case 'raw':
			return parseRawRecord(component.rawJson, 'Component JSON');
	}
}

function textDisplayToPayload(text: TextDisplayDraft): Record<string, unknown> | null {
	return text.content.trim() ? withApiId(text, { type: componentTypes.textDisplay, content: text.content }) : null;
}

function actionRowChildToPayload(child: ActionRowChildDraft): Record<string, unknown> | null {
	if (child.kind === 'button') return buttonDraftToPayload(child);
	if (child.kind === 'select') return selectDraftToPayload(child);
	return parseRawRecord(child.rawJson, 'Action row child JSON');
}

function accessoryDraftToPayload(accessory: SectionAccessoryDraft): Record<string, unknown> | null {
	if (accessory.kind === 'thumbnail')
		return accessory.url.trim()
			? withApiId(accessory, {
				type: componentTypes.thumbnail,
				media: { url: accessory.url.trim() },
				description: optionalString(accessory.description),
				spoiler: accessory.spoiler || undefined
			})
			: null;
	if (accessory.kind === 'buttonAccessory') return buttonDraftToPayload(accessory.button);
	return parseRawRecord(accessory.rawJson, 'Accessory JSON');
}

function buttonDraftToPayload(button: ButtonDraft): Record<string, unknown> | null {
	const emoji = createEmojiPayload(button);
	if (button.style === 6)
		return button.skuId.trim()
			? stripUndefined({ type: componentTypes.button, style: 6, sku_id: button.skuId.trim(), disabled: button.disabled || undefined })
			: null;
	if (!button.label.trim()) return null;
	if (button.style === 5)
		return button.url.trim()
			? stripUndefined({
				type: componentTypes.button,
				style: 5,
				label: button.label.trim(),
				url: button.url.trim(),
				emoji,
				disabled: button.disabled || undefined
			})
			: null;
	return stripUndefined({
		type: componentTypes.button,
		style: button.style,
		label: button.label.trim(),
		custom_id: button.customId.trim() || `support_tag:${button.draftId}`,
		emoji,
		disabled: button.disabled || undefined
	});
}

function selectDraftToPayload(select: SelectMenuDraft): Record<string, unknown> | null {
	const base = stripUndefined({
		type: select.selectType,
		custom_id: select.customId.trim() || `support_tag:${select.draftId}`,
		placeholder: optionalString(select.placeholder),
		min_values: parseOptionalInteger(select.minValues),
		max_values: parseOptionalInteger(select.maxValues),
		disabled: select.disabled || undefined
	});
	if (select.selectType === componentTypes.stringSelect) {
		const options = select.options.map(selectOptionToPayload).filter((option): option is Record<string, unknown> => Boolean(option));
		return options.length ? { ...base, options: options.slice(0, 25) } : null;
	}
	const defaultValues = select.defaultValues.map(defaultValueToPayload).filter((value): value is Record<string, unknown> => Boolean(value));
	const channelTypes = select.selectType === componentTypes.channelSelect ? parseNumberList(select.channelTypes) : undefined;
	return stripUndefined({
		...base,
		default_values: defaultValues.length ? defaultValues : undefined,
		channel_types: channelTypes?.length ? channelTypes : undefined
	});
}

function selectOptionToPayload(option: SelectOptionDraft): Record<string, unknown> | null {
	if (!option.label.trim() || !option.value.trim()) return null;
	return stripUndefined({
		label: option.label.trim(),
		value: option.value.trim(),
		description: optionalString(option.description),
		emoji: createEmojiPayload(option),
		default: option.default || undefined
	});
}

function defaultValueToPayload(defaultValue: SelectDefaultValueDraft): Record<string, unknown> | null {
	return defaultValue.id.trim() ? { id: defaultValue.id.trim(), type: defaultValue.type } : null;
}

function mediaItemDraftToPayload(item: MediaGalleryItemDraft): Record<string, unknown> | null {
	return item.url.trim()
		? stripUndefined({ media: { url: item.url.trim() }, description: optionalString(item.description), spoiler: item.spoiler || undefined })
		: null;
}

function createTextDisplayDraft(input: Partial<TextDisplayDraft> = {}): TextDisplayDraft {
	return { draftId: createDraftId(), apiId: input.apiId ?? '', content: input.content ?? '' };
}

function createTextComponent(input: Partial<TextComponentDraft> = {}): TextComponentDraft {
	return { ...createTextDisplayDraft(input), kind: 'text' };
}

function createContainerComponent(): ContainerComponentDraft {
	return { draftId: createDraftId(), apiId: '', kind: 'container', useAccent: false, accentColor: '#2f80ed', spoiler: false, children: [] };
}

function createSectionComponent(): SectionComponentDraft {
	return { draftId: createDraftId(), apiId: '', kind: 'section', texts: [createTextDisplayDraft()], accessory: createThumbnailAccessory() };
}

function createSeparatorComponent(): SeparatorComponentDraft {
	return { draftId: createDraftId(), apiId: '', kind: 'separator', divider: true, spacing: '' };
}

function createMediaGalleryComponent(): MediaGalleryComponentDraft {
	return { draftId: createDraftId(), apiId: '', kind: 'mediaGallery', items: [createMediaGalleryItem()] };
}

function createMediaGalleryItem(input: Partial<MediaGalleryItemDraft> = {}): MediaGalleryItemDraft {
	return { draftId: createDraftId(), url: input.url ?? '', description: input.description ?? '', spoiler: input.spoiler ?? false };
}

function createFileComponent(): FileComponentDraft {
	return { draftId: createDraftId(), apiId: '', kind: 'file', url: '' };
}

function createActionRowComponent(): ActionRowComponentDraft {
	return { draftId: createDraftId(), apiId: '', kind: 'actionRow', children: [] };
}

function createButtonDraft(input: Partial<ButtonDraft> = {}): ButtonDraft {
	const draftId = createDraftId();
	return {
		draftId,
		kind: 'button',
		style: input.style ?? 1,
		label: input.label ?? '',
		customId: input.customId ?? `support_tag:${draftId}`,
		url: input.url ?? '',
		skuId: input.skuId ?? '',
		disabled: input.disabled ?? false,
		emojiName: input.emojiName ?? '',
		emojiId: input.emojiId ?? '',
		emojiAnimated: input.emojiAnimated ?? false
	};
}

function createSelectDraft(selectType: SelectMenuType): SelectMenuDraft {
	const draftId = createDraftId();
	return {
		draftId,
		kind: 'select',
		selectType,
		customId: `support_tag:${draftId}`,
		placeholder: '',
		minValues: '',
		maxValues: '',
		disabled: false,
		options: selectType === componentTypes.stringSelect ? [createSelectOption()] : [],
		defaultValues: [],
		channelTypes: ''
	};
}

function createSelectOption(input: Partial<SelectOptionDraft> = {}): SelectOptionDraft {
	return {
		draftId: createDraftId(),
		label: input.label ?? '',
		value: input.value ?? '',
		description: input.description ?? '',
		default: input.default ?? false,
		emojiName: input.emojiName ?? '',
		emojiId: input.emojiId ?? '',
		emojiAnimated: input.emojiAnimated ?? false
	};
}

function createSelectDefaultValue(selectType: SelectMenuType): SelectDefaultValueDraft {
	return {
		draftId: createDraftId(),
		id: '',
		type: selectType === componentTypes.roleSelect ? 'role' : selectType === componentTypes.channelSelect ? 'channel' : 'user'
	};
}

function createThumbnailAccessory(input: Partial<ThumbnailAccessoryDraft> = {}): ThumbnailAccessoryDraft {
	return {
		draftId: createDraftId(),
		apiId: input.apiId ?? '',
		kind: 'thumbnail',
		url: input.url ?? '',
		description: input.description ?? '',
		spoiler: input.spoiler ?? false
	};
}

function createButtonAccessory(input?: ButtonDraft): ButtonAccessoryDraft {
	return { kind: 'buttonAccessory', button: input ?? createButtonDraft() };
}

function createRawAccessory(value: unknown): RawAccessoryDraft {
	return { draftId: createDraftId(), kind: 'rawAccessory', rawJson: JSON.stringify(value, null, 2) };
}

function createRawComponent(value: unknown): RawComponentDraft {
	return { draftId: createDraftId(), apiId: '', kind: 'raw', rawJson: JSON.stringify(value, null, 2) };
}

function sectionTextsToDrafts(value: unknown): TextDisplayDraft[] {
	return Array.isArray(value)
		? value
			.map((entry) => asRecord(entry))
			.filter((entry): entry is Record<string, unknown> => entry !== null && entry.type === componentTypes.textDisplay)
			.map((entry) => createTextDisplayDraft({ apiId: componentApiId(entry), content: stringValue(entry.content) }))
		: [];
}

function mediaItemToDraft(value: unknown): MediaGalleryItemDraft {
	const record = asRecord(value);
	return createMediaGalleryItem({
		url: stringValue(asRecord(record?.media)?.url),
		description: stringValue(record?.description),
		spoiler: record?.spoiler === true
	});
}

function accessoryToDraft(value: unknown): SectionAccessoryDraft {
	const record = asRecord(value);
	if (!record) return createThumbnailAccessory();
	if (record.type === componentTypes.thumbnail)
		return createThumbnailAccessory({
			apiId: componentApiId(record),
			url: stringValue(asRecord(record.media)?.url),
			description: stringValue(record.description),
			spoiler: record.spoiler === true
		});
	if (record.type === componentTypes.button) return createButtonAccessory(buttonToDraft(record));
	return createRawAccessory(value);
}

function actionRowChildToDraft(value: unknown): ActionRowChildDraft {
	const record = asRecord(value);
	if (!record) return { draftId: createDraftId(), kind: 'rawActionChild', rawJson: JSON.stringify(value, null, 2) };
	if (record.type === componentTypes.button) return buttonToDraft(record);
	if (isSelectType(record.type)) return selectToDraft(record);
	return { draftId: createDraftId(), kind: 'rawActionChild', rawJson: JSON.stringify(value, null, 2) };
}

function buttonToDraft(record: Record<string, unknown>): ButtonDraft {
	const emoji = asRecord(record.emoji);
	return createButtonDraft({
		style: typeof record.style === 'number' ? record.style : 1,
		label: stringValue(record.label),
		customId: stringValue(record.custom_id),
		url: stringValue(record.url),
		skuId: stringValue(record.sku_id),
		disabled: record.disabled === true,
		emojiName: stringValue(emoji?.name),
		emojiId: stringValue(emoji?.id),
		emojiAnimated: emoji?.animated === true
	});
}

function selectToDraft(record: Record<string, unknown>): SelectMenuDraft {
	const select = createSelectDraft(record.type as SelectMenuType);
	return {
		...select,
		customId: stringValue(record.custom_id) || select.customId,
		placeholder: stringValue(record.placeholder),
		minValues: stringValue(record.min_values),
		maxValues: stringValue(record.max_values),
		disabled: record.disabled === true,
		options: Array.isArray(record.options) ? record.options.map(optionToDraft) : [],
		defaultValues: Array.isArray(record.default_values) ? record.default_values.map(defaultValueToDraft) : [],
		channelTypes: Array.isArray(record.channel_types) ? record.channel_types.join(', ') : ''
	};
}

function optionToDraft(value: unknown): SelectOptionDraft {
	const record = asRecord(value);
	const emoji = asRecord(record?.emoji);
	return createSelectOption({
		label: stringValue(record?.label),
		value: stringValue(record?.value),
		description: stringValue(record?.description),
		default: record?.default === true,
		emojiName: stringValue(emoji?.name),
		emojiId: stringValue(emoji?.id),
		emojiAnimated: emoji?.animated === true
	});
}

function defaultValueToDraft(value: unknown): SelectDefaultValueDraft {
	const record = asRecord(value);
	return {
		draftId: createDraftId(),
		id: stringValue(record?.id),
		type: record?.type === 'role' || record?.type === 'channel' ? record.type : 'user'
	};
}

function replaceActionRowChild(children: ActionRowChildDraft[], nextChild: ActionRowChildDraft) {
	return children.map((child) => (child.draftId === nextChild.draftId ? nextChild : child));
}

function updateByDraftId<T extends { draftId: string }>(items: T[], draftId: string, patch: Partial<T>) {
	return items.map((item) => (item.draftId === draftId ? { ...item, ...patch } : item));
}

function componentKindLabel(kind: ComponentKind) {
	return {
		text: 'Text display',
		container: 'Container',
		section: 'Section',
		separator: 'Separator',
		mediaGallery: 'Media gallery',
		file: 'File',
		actionRow: 'Action row',
		raw: 'Unsupported component'
	}[kind];
}

function componentDescription(component: ComponentDraft) {
	if (component.kind === 'text') return component.content.split('\n')[0]?.slice(0, 80) || 'Text display';
	if (component.kind === 'container') return `${component.children.length} child component(s)`;
	if (component.kind === 'section')
		return `${component.texts.length} text display(s) with ${component.accessory.kind === 'buttonAccessory' ? 'button' : component.accessory.kind}`;
	if (component.kind === 'mediaGallery') return `${component.items.length} media item(s)`;
	if (component.kind === 'file') return component.url || 'File URL';
	if (component.kind === 'actionRow') return `${component.children.length} interactive item(s)`;
	if (component.kind === 'separator') return component.divider ? 'Divider line' : 'Spacing only';
	return 'Preserved as editable raw JSON';
}

function actionRowChildLabel(child: ActionRowChildDraft, index: number) {
	if (child.kind === 'button') return `Button ${index + 1}`;
	if (child.kind === 'select') return selectTypeLabel(child.selectType);
	return `Raw item ${index + 1}`;
}

function selectTypeForKind(kind: 'stringSelect' | 'userSelect' | 'roleSelect' | 'mentionableSelect' | 'channelSelect'): SelectMenuType {
	return {
		stringSelect: componentTypes.stringSelect,
		userSelect: componentTypes.userSelect,
		roleSelect: componentTypes.roleSelect,
		mentionableSelect: componentTypes.mentionableSelect,
		channelSelect: componentTypes.channelSelect
	}[kind];
}

function selectTypeLabel(type: SelectMenuType) {
	return selectTypes.find((entry) => entry.value === type)?.label ?? 'Select menu';
}

function isSelectType(type: unknown): type is SelectMenuType {
	return (
		type === componentTypes.stringSelect ||
		type === componentTypes.userSelect ||
		type === componentTypes.roleSelect ||
		type === componentTypes.mentionableSelect ||
		type === componentTypes.channelSelect
	);
}

function withApiId<T extends Record<string, unknown>>(component: BaseComponentDraft, payload: T): T {
	const id = parseOptionalInteger(component.apiId);
	return id == null ? payload : ({ id, ...payload } as T);
}

function createEmojiPayload(input: { emojiName: string; emojiId: string; emojiAnimated: boolean }) {
	if (!input.emojiName.trim() && !input.emojiId.trim()) return undefined;
	return stripUndefined({ name: optionalString(input.emojiName), id: optionalString(input.emojiId), animated: input.emojiAnimated || undefined });
}

function parseRawRecord(value: string, label: string): Record<string, unknown> | null {
	try {
		const parsed = JSON.parse(value) as unknown;
		const record = asRecord(parsed);
		if (!record) throw new Error(`${label} must be an object.`);
		return record;
	} catch (error) {
		throw new Error(error instanceof Error ? error.message : `${label} is invalid.`);
	}
}

function componentApiId(record: Record<string, unknown>) {
	return typeof record.id === 'number' || typeof record.id === 'string' ? String(record.id) : '';
}

function parseOptionalInteger(value: string) {
	if (!value.trim()) return undefined;
	const parsed = Number.parseInt(value, 10);
	return Number.isFinite(parsed) ? parsed : undefined;
}

function parseNumberList(value: string) {
	return value
		.split(',')
		.map((entry) => Number.parseInt(entry.trim(), 10))
		.filter((entry) => Number.isFinite(entry));
}

function optionalString(value: string) {
	return value.trim() || undefined;
}

function numberToHex(value: number) {
	return `#${Math.max(0, Math.min(0xffffff, value)).toString(16).padStart(6, '0')}`;
}

function hexToNumber(value: string) {
	const normalized = value.replace(/^#/, '');
	const parsed = Number.parseInt(normalized, 16);
	return Number.isFinite(parsed) ? parsed : undefined;
}

function toDateTimeLocal(value: string | undefined) {
	if (!value) return '';
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return '';
	return date.toISOString().slice(0, 16);
}

function formatPreviewTimestamp(value: string) {
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? value : dashboardDateTimeFormatter.format(date);
}

function replacePreviewVariables(value: string) {
	return value
		.replace(/\{(?:user|member)(?:\.mention)?\}/g, '@thread-owner')
		.replace(/\{(?:user|member)\.id\}/g, '123456789012345678')
		.replace(/\{(?:user|member)\.(?:display_name|displayName)\}/g, 'thread-owner');
}

function splitCodeBlocks(value: string) {
	const blocks: { type: 'text' | 'code'; content: string }[] = [];
	const regex = /```(?:\w+)?\n?([\s\S]*?)```/g;
	let lastIndex = 0;
	let match: RegExpExecArray | null;
	while ((match = regex.exec(value))) {
		if (match.index > lastIndex) blocks.push({ type: 'text', content: value.slice(lastIndex, match.index) });
		blocks.push({ type: 'code', content: match[1] ?? '' });
		lastIndex = regex.lastIndex;
	}
	if (lastIndex < value.length) blocks.push({ type: 'text', content: value.slice(lastIndex) });
	return blocks.length ? blocks : [{ type: 'text' as const, content: value }];
}

function parseInlineMarkdown(value: string): React.ReactNode[] {
	const nodes: React.ReactNode[] = [];
	const regex = /(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|_[^_]+_|\*[^*]+\*)/g;
	let lastIndex = 0;
	let match: RegExpExecArray | null;
	while ((match = regex.exec(value))) {
		if (match.index > lastIndex) nodes.push(value.slice(lastIndex, match.index));
		const token = match[0];
		const key = `${match.index}-${token}`;
		if (token.startsWith('[')) {
			const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
			nodes.push(
				linkMatch ? (
					<a key={key} className="text-[#00a8fc] hover:underline" href={linkMatch[2]} target="_blank" rel="noreferrer">
						{linkMatch[1]}
					</a>
				) : (
					token
				)
			);
		} else if (token.startsWith('**') || token.startsWith('__')) {
			nodes.push(
				<strong key={key} className="font-bold">
					{token.slice(2, -2)}
				</strong>
			);
		} else if (token.startsWith('`')) {
			nodes.push(
				<code key={key} className="rounded bg-[#1e1f22] px-1 py-0.5 font-mono text-[0.85em]">
					{token.slice(1, -1)}
				</code>
			);
		} else {
			nodes.push(<em key={key}>{token.slice(1, -1)}</em>);
		}
		lastIndex = regex.lastIndex;
	}
	if (lastIndex < value.length) nodes.push(value.slice(lastIndex));
	return nodes;
}

function buttonPreviewClassName(style: unknown) {
	const base = 'inline-flex h-8 items-center rounded px-3 text-sm font-semibold text-white transition';
	if (style === 3) return `${base} bg-[#248046]`;
	if (style === 4) return `${base} bg-[#da373c]`;
	if (style === 2 || style === 5 || style === 6) return `${base} bg-[#4e5058]`;
	return `${base} bg-[#5865f2]`;
}

function createDraftId() {
	return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function stringValue(value: unknown) {
	if (typeof value === 'string') return value;
	if (typeof value === 'number') return String(value);
	return '';
}

function stripUndefined<T extends Record<string, unknown>>(value: T): T {
	return Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined)) as T;
}

function asRecord(value: unknown): Record<string, unknown> | null {
	return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}
