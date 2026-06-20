'use client';

import { ArrowUpDown, Eye, Loader2, Pencil, Plus, Save, Search, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type React from 'react';
import { DiscohookTagEditorFrame, type DiscohookTagEditorFrameHandle } from '@/components/DiscohookTagEditorFrame';
import { isComponentsV2SupportTagMessageData } from '@/lib/discohookSupportTags';
import type { StaffTag, StaffTagResponse, SupportTagMessageData } from '@/lib/types';

interface StaffTagsManagerProps {
  guildId: string;
  botProfile: {
    username: string;
    avatarUrl: string | null;
  } | null;
  prefix: string;
  pluginEnabled: boolean;
  initialTags: StaffTag[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

interface StaffTagEditorSession {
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

export function StaffTagsManager({ guildId, botProfile, prefix, pluginEnabled, initialTags, canCreate, canEdit, canDelete }: StaffTagsManagerProps) {
  const [tags, setTags] = useState(initialTags);
  const [isPluginEnabled, setIsPluginEnabled] = useState(pluginEnabled);
  const [query, setQuery] = useState('');
  const [sortMode, setSortMode] = useState<TagSortMode>('name');
  const [editorSession, setEditorSession] = useState<StaffTagEditorSession | null>(null);
  const [previewTag, setPreviewTag] = useState<StaffTag | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<StaffTag | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingName, setDeletingName] = useState<string | null>(null);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const filteredTags = useMemo(() => filterAndSortTags(tags, query, sortMode), [query, sortMode, tags]);
  const componentTagCount = useMemo(() => tags.filter((tag) => isComponentsV2SupportTagMessageData(tag.messageData)).length, [tags]);

  useEffect(() => setIsPluginEnabled(pluginEnabled), [pluginEnabled]);

  function openCreate() {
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

  function openEdit(tag: StaffTag) {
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
      setEditorError('You do not have permission to save staff tag commands.');
      return;
    }

    const name = editorSession.name.trim();
    if (!name) {
      setEditorError('Command name is required.');
      return;
    }

    const messageData = messageDataOverride ?? editorSession.messageData;
    if (!messageData) {
      setEditorError('Command message needs content, embeds, or components.');
      return;
    }

    setSaving(true);
    const response = await fetch(
      `/api/jasper/dashboard/guilds/${guildId}/plugins/staff-tags/tags${editorSession.originalName ? `/${encodeURIComponent(editorSession.originalName)}` : ''}`,
      {
        method: editorSession.originalName ? 'PATCH' : 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name, messageData })
      }
    );
    setSaving(false);

    const payload = (await response.json().catch(() => null)) as (StaffTagResponse & { error?: string }) | null;
    if (!response.ok || !payload?.tag) {
      setEditorError(payload?.error ?? 'Unable to save staff tag command.');
      return;
    }

    setTags((currentTags) => {
      const withoutOld = currentTags.filter((tag) => tag.name !== editorSession.originalName && tag.name !== payload.tag.name);
      return [...withoutOld, payload.tag].sort((left, right) => left.name.localeCompare(right.name));
    });
    setPreviewTag((currentTag) =>
      currentTag?.name === editorSession.originalName || currentTag?.name === payload.tag.name ? payload.tag : currentTag
    );
    if (typeof payload.pluginEnabled === 'boolean') setIsPluginEnabled(payload.pluginEnabled);
    setEditorSession(null);
    setMessage({ tone: 'success', text: `Saved ${payload.tag.name}.` });
  }

  async function deleteTag(tag: StaffTag) {
    if (!canDelete) return;
    setDeletingName(tag.name);
    setMessage(null);
    const response = await fetch(`/api/jasper/dashboard/guilds/${guildId}/plugins/staff-tags/tags/${encodeURIComponent(tag.name)}`, {
      method: 'DELETE'
    });
    setDeletingName(null);

    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      setMessage({ tone: 'error', text: payload?.error ?? 'Unable to delete staff tag command.' });
      return;
    }

    setTags((currentTags) => currentTags.filter((currentTag) => currentTag.name !== tag.name));
    setPreviewTag((currentTag) => (currentTag?.name === tag.name ? null : currentTag));
    setConfirmDelete(null);
    setEditorSession((currentSession) => (currentSession?.originalName === tag.name ? null : currentSession));
    setMessage({ tone: 'success', text: `Deleted ${tag.name}.` });
  }

  return (
    <section className="rounded-[30px] border border-white/10 bg-[linear-gradient(180deg,rgba(10,20,34,0.9),rgba(7,17,31,0.92))] p-6 shadow-[0_30px_80px_rgba(0,0,0,0.3)] sm:p-7">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div>
          <p className="text-[0.68rem] font-black uppercase tracking-[0.22em] text-orange-100/80">Prefix command library</p>
          <h2 className="mt-2 text-2xl font-black text-white">Staff tags</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Build staff-only prefix commands with the same rich editor used by support tags.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <AccessPill label={isPluginEnabled ? 'Enabled' : 'Disabled'} tone={isPluginEnabled ? 'success' : 'danger'} />
            <AccessPill label={`Example: ${prefix}lvl5`} tone="success" />
            <AccessPill label={`${componentTagCount.toLocaleString('en-US')} Components V2`} />
            {canCreate || canEdit ? <AccessPill label="Editing enabled" /> : null}
            {canDelete ? <AccessPill label="Deletion enabled" tone="danger" /> : null}
            {!canCreate && !canEdit && !canDelete ? <AccessPill label="Read only" /> : null}
          </div>
        </div>
        {canCreate ? (
          <button
            className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-white/8 px-4 text-sm font-black text-white transition hover:bg-white/12"
            type="button"
            onClick={openCreate}
          >
            <Plus aria-hidden className="size-4" />
            New command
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

      {!isPluginEnabled ? (
        <p className="mt-5 rounded-2xl border border-orange-300/20 bg-orange-300/10 px-4 py-3 text-sm font-semibold text-orange-100">
          Staff tag commands are saved, but this plugin is disabled for the guild. Enable Staff Tags with the switch above before using{' '}
          <span className="font-black text-white">
            {prefix}
            test
          </span>{' '}
          in Discord.
        </p>
      ) : null}

      <div className="mt-6 grid gap-4 rounded-[24px] border border-white/8 bg-slate-950/35 p-4 lg:grid-cols-[minmax(0,1fr)_14rem] lg:items-end">
        <div>
          <div className="flex flex-wrap gap-2">
            <TagMetric label="Commands" value={tags.length.toLocaleString('en-US')} />
            <TagMetric label="Components V2" value={componentTagCount.toLocaleString('en-US')} />
            <TagMetric label="Uses" value={tags.reduce((total, tag) => total + tag.uses, 0).toLocaleString('en-US')} />
          </div>
          <label className="mt-4 flex min-h-11 items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 text-sm font-semibold text-slate-300 focus-within:border-orange-300/40 focus-within:bg-white/7">
            <Search aria-hidden className="size-4 text-slate-500" />
            <span className="sr-only">Search staff tags</span>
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
        {tags.length === 0 ? <EmptyState onCreate={canCreate ? openCreate : undefined} /> : null}
        {tags.length > 0 && filteredTags.length === 0 ? <NoMatchesState query={query} onClear={() => setQuery('')} /> : null}
        {filteredTags.length > 0 ? (
          <div className="hidden grid-cols-[minmax(0,1.4fr)_8rem_10rem_minmax(14rem,auto)] gap-3 px-4 text-[0.68rem] font-black uppercase tracking-[0.16em] text-slate-500 lg:grid">
            <span>Command</span>
            <span>Type</span>
            <span>Activity</span>
            <span className="text-right">Actions</span>
          </div>
        ) : null}
        {filteredTags.map((tag) => (
          <StaffTagRow
            key={tag.id}
            tag={tag}
            prefix={prefix}
            deleting={deletingName === tag.name}
            canEdit={canEdit}
            canDelete={canDelete}
            onPreview={() => setPreviewTag(tag)}
            onEdit={() => openEdit(tag)}
            onDelete={() => setConfirmDelete(tag)}
          />
        ))}
      </div>

      {editorSession ? (
        <StaffTagEditorDialog
          session={editorSession}
          botProfile={botProfile}
          prefix={prefix}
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

      {previewTag ? (
        <PreviewDialog
          tag={previewTag}
          prefix={prefix}
          canEdit={canEdit}
          canDelete={canDelete}
          deleting={deletingName === previewTag.name}
          onClose={() => setPreviewTag(null)}
          onEdit={() => openEdit(previewTag)}
          onDelete={() => setConfirmDelete(previewTag)}
        />
      ) : null}
      {confirmDelete && canDelete ? (
        <DeleteDialog
          tag={confirmDelete}
          prefix={prefix}
          deleting={deletingName === confirmDelete.name}
          onClose={() => setConfirmDelete(null)}
          onConfirm={() => deleteTag(confirmDelete)}
        />
      ) : null}
    </section>
  );
}

function StaffTagRow({
  tag,
  prefix,
  deleting,
  canEdit,
  canDelete,
  onPreview,
  onEdit,
  onDelete
}: {
  tag: StaffTag;
  prefix: string;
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
          <h3 className="truncate text-base font-black text-white">
            <span className="text-orange-100">{prefix}</span>
            {tag.name}
          </h3>
        </div>
        <p className="mt-2 line-clamp-2 text-sm font-semibold leading-6 text-slate-400">
          {tag.content || tag.messageData.content || 'Rich staff tag'}
        </p>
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
      </div>
    </article>
  );
}

function StaffTagEditorDialog({
  session,
  botProfile,
  prefix,
  saving,
  error,
  onClose,
  onNameChange,
  onMessageDataChange,
  onError,
  onSave
}: {
  session: StaffTagEditorSession;
  botProfile: StaffTagsManagerProps['botProfile'];
  prefix: string;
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
      const errorMessage = caughtError instanceof Error ? caughtError.message : 'Unable to read the command editor payload.';
      onError(errorMessage);
    } finally {
      setRequestingState(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 p-0 backdrop-blur-sm sm:p-4" role="dialog" aria-modal="true" aria-label="Staff tag editor">
      <div className="mx-auto flex h-full max-w-[1180px] flex-col overflow-hidden border border-white/10 bg-[linear-gradient(180deg,rgba(10,20,34,0.98),rgba(7,17,31,0.98))] shadow-[0_40px_120px_rgba(0,0,0,0.45)] sm:rounded-[28px]">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <p className="text-[0.68rem] font-black uppercase tracking-[0.18em] text-orange-100/80">Staff tag command</p>
            <h3 className="truncate text-lg font-black text-white">
              {session.originalName ? `Edit ${prefix}${session.originalName}` : 'New command'}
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
            <label className="grid gap-2 text-sm font-bold text-slate-300">
              <span>Command name</span>
              <div className="grid grid-cols-[auto_minmax(0,1fr)] overflow-hidden rounded-2xl border border-white/10 bg-slate-950/70 focus-within:border-orange-300/40">
                <span className="grid min-h-11 place-items-center border-r border-white/10 px-3 text-sm font-black text-orange-100">
                  {prefix}
                </span>
                <input
                  className="min-h-11 bg-transparent px-3 text-white outline-none placeholder:text-slate-500"
                  value={session.name}
                  placeholder="lvl5"
                  onChange={(event) => onNameChange(event.target.value)}
                />
              </div>
            </label>
            {error ? (
              <p className="rounded-2xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm font-semibold text-red-200">{error}</p>
            ) : null}
            <DiscohookTagEditorFrame
              ref={editorFrameRef}
              editorKey={session.editorKey}
              tagName={session.name ? `${prefix}${session.name}` : 'New staff command'}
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
            {session.originalName ? 'Save command' : 'Create command'}
          </button>
        </div>
      </div>
    </div>
  );
}

function PreviewDialog({
  tag,
  prefix,
  canEdit,
  canDelete,
  deleting,
  onClose,
  onEdit,
  onDelete
}: {
  tag: StaffTag;
  prefix: string;
  canEdit: boolean;
  canDelete: boolean;
  deleting: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const embeds = tag.messageData.embeds ?? [];
  const componentCount = Array.isArray(tag.messageData.components) ? tag.messageData.components.length : 0;
  const isComponentsV2 = isComponentsV2SupportTagMessageData(tag.messageData);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/75 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${prefix}${tag.name}`}
    >
      <div className="flex h-full w-full max-w-xl flex-col overflow-hidden rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,rgba(10,20,34,0.98),rgba(7,17,31,0.98))] shadow-[0_40px_120px_rgba(0,0,0,0.45)]">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="min-w-0">
            <p className="text-[0.68rem] font-black uppercase tracking-[0.18em] text-orange-100/80">Staff tag</p>
            <h3 className="mt-1 truncate text-xl font-black text-white">
              {prefix}
              {tag.name}
            </h3>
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
              {tag.content || tag.messageData.content || 'Rich staff tag'}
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
        </div>
      </div>
    </div>
  );
}

function DeleteDialog({
  tag,
  prefix,
  deleting,
  onClose,
  onConfirm
}: {
  tag: StaffTag;
  prefix: string;
  deleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Delete staff tag"
    >
      <div className="w-full max-w-md rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,rgba(10,20,34,0.98),rgba(7,17,31,0.98))] p-5 shadow-[0_30px_90px_rgba(0,0,0,0.45)]">
        <h3 className="text-lg font-black text-white">
          Delete {prefix}
          {tag.name}?
        </h3>
        <p className="mt-3 text-sm font-semibold leading-6 text-slate-400">
          This staff tag will be removed from the dashboard and prefix command listener.
        </p>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            className="inline-flex h-11 items-center justify-center rounded-2xl bg-white/8 px-4 text-sm font-black text-white transition hover:bg-white/12 disabled:cursor-not-allowed disabled:opacity-60"
            type="button"
            disabled={deleting}
            onClick={onClose}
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

function AccessPill({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'success' | 'danger' }) {
  const className = {
    neutral: 'border-white/10 bg-white/5 text-slate-300',
    success: 'border-emerald-300/25 bg-emerald-300/12 text-emerald-200',
    danger: 'border-red-300/25 bg-red-300/12 text-red-200'
  }[tone];
  return <span className={`rounded-full border px-2.5 py-1 text-xs font-black ${className}`}>{label}</span>;
}

function TagMetric({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-black text-slate-300">
      <span className="text-slate-500">{label}</span>
      <span className="text-white">{value}</span>
    </span>
  );
}

function TagPreviewMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/4 px-3 py-3">
      <p className="text-[0.64rem] font-black uppercase tracking-[0.18em] text-slate-500">{label}</p>
      <p className="mt-1 text-sm font-black text-white">{value}</p>
    </div>
  );
}

function EmptyState({ onCreate }: { onCreate?: () => void }) {
  return (
    <div className="rounded-[24px] border border-dashed border-white/14 bg-white/4 p-6 text-center">
      <p className="font-black text-white">No staff tag commands yet</p>
      <p className="mt-2 text-sm leading-6 text-slate-400">
        Create commands like lvl5, rules, or vip-info, then staff can type the guild prefix plus that command name.
      </p>
      {onCreate ? (
        <button
          className="mt-4 inline-flex h-10 items-center justify-center gap-2 rounded-2xl bg-orange-300 px-4 text-sm font-black text-slate-950 transition hover:bg-orange-200"
          type="button"
          onClick={onCreate}
        >
          <Plus aria-hidden className="size-4" />
          Create first command
        </button>
      ) : null}
    </div>
  );
}

function NoMatchesState({ query, onClear }: { query: string; onClear: () => void }) {
  return (
    <div className="rounded-[24px] border border-white/10 bg-white/4 p-5 text-center">
      <p className="font-black text-white">No commands match "{query}"</p>
      <button className="mt-3 text-sm font-black text-orange-200 hover:text-orange-100" type="button" onClick={onClear}>
        Clear search
      </button>
    </div>
  );
}

function filterAndSortTags(tags: StaffTag[], query: string, sortMode: TagSortMode) {
  const needle = query.trim().toLowerCase();
  const filtered = needle ? tags.filter((tag) => getSearchText(tag).includes(needle)) : tags;

  return [...filtered].sort((left, right) => {
    if (sortMode === 'updated') return compareTimestamp(right.updatedAt, left.updatedAt) || left.name.localeCompare(right.name);
    if (sortMode === 'uses') return right.uses - left.uses || left.name.localeCompare(right.name);
    return left.name.localeCompare(right.name);
  });
}

function compareTimestamp(left: string | null, right: string | null) {
  return new Date(left ?? 0).getTime() - new Date(right ?? 0).getTime();
}

function getSearchText(tag: StaffTag) {
  const parts = [tag.name, tag.title, tag.content, tag.footer, tag.messageData.content];
  for (const embed of tag.messageData.embeds ?? []) {
    parts.push(embed.title, embed.description, embed.footer?.text, embed.author?.name);
    for (const field of embed.fields ?? []) parts.push(field.name, field.value);
  }

  return parts.filter(Boolean).join('\n').toLowerCase();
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
