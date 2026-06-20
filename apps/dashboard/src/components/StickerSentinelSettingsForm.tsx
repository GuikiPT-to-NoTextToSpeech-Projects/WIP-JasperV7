'use client';

import { Loader2, Save } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { DashboardChannel, StickerSentinelSettings } from '@/lib/types';

interface StickerSentinelSettingsFormProps {
	guildId: string;
	channels: DashboardChannel[];
	settings: StickerSentinelSettings;
}

export function StickerSentinelSettingsForm({ guildId, channels, settings }: StickerSentinelSettingsFormProps) {
	const router = useRouter();
	const selectableChannels = channels.filter((channel) => channel.selectable);
	const [form, setForm] = useState({
		logChannelId: settings.logChannelId ?? '',
		alertMention: settings.alertMention ?? '',
		deleteMessages: settings.deleteMessages ?? true
	});
	const [saving, setSaving] = useState(false);
	const [message, setMessage] = useState<{ severity: 'success' | 'error'; text: string } | null>(null);

	async function save() {
		setSaving(true);
		setMessage(null);

		const response = await fetch(`/api/jasper/dashboard/guilds/${guildId}/plugins/sticker-sentinel/settings`, {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({
				logChannelId: form.logChannelId || null,
				alertMention: form.alertMention.trim() || null,
				deleteMessages: form.deleteMessages
			})
		});

		setSaving(false);
		if (!response.ok) {
			const payload = (await response.json().catch(() => null)) as { error?: string } | null;
			setMessage({ severity: 'error', text: payload?.error ?? 'Unable to save Sticker Sentinel settings.' });
			return;
		}

		setMessage({ severity: 'success', text: 'Sticker Sentinel settings saved.' });
		router.refresh();
	}

	return (
		<section className="rounded-[30px] border border-white/10 bg-[linear-gradient(180deg,rgba(10,20,34,0.9),rgba(7,17,31,0.92))] p-6 shadow-[0_30px_80px_rgba(0,0,0,0.3)] sm:p-7">
			<div>
				<p className="text-[0.68rem] font-black uppercase tracking-[0.22em] text-orange-100/80">Moderation guard</p>
				<h2 className="mt-2 text-2xl font-black text-white">Sticker Sentinel settings</h2>
				<p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
					Configure forwarded sticker bypass enforcement and where moderation logs are sent.
				</p>
			</div>

			{message ? <StatusMessage message={message} /> : null}

			<div className="mt-6 grid gap-4 rounded-[24px] border border-white/8 bg-white/4 p-4 sm:p-5">
				<label className="grid gap-2">
					<span className="text-sm font-bold text-slate-200">Log channel</span>
					<select
						className="h-12 rounded-2xl border border-white/10 bg-slate-950 px-4 text-sm font-semibold text-white outline-none transition focus:border-orange-300 focus:ring-2 focus:ring-orange-300/20"
						value={form.logChannelId}
						onChange={(event) => setForm((current) => ({ ...current, logChannelId: event.target.value }))}
					>
						<option value="">Not set</option>
						{selectableChannels.map((channel) => (
							<option key={channel.id} value={channel.id}>
								#{channel.name}
							</option>
						))}
					</select>
				</label>

				<label className="grid gap-2">
					<span className="text-sm font-bold text-slate-200">Alert mention</span>
					<input
						className="h-12 rounded-2xl border border-white/10 bg-slate-950 px-4 text-sm font-semibold text-white outline-none transition placeholder:text-slate-600 focus:border-orange-300 focus:ring-2 focus:ring-orange-300/20"
						maxLength={128}
						placeholder="<@&roleId> or <@userId>"
						value={form.alertMention}
						onChange={(event) => setForm((current) => ({ ...current, alertMention: event.target.value }))}
					/>
				</label>

				<label className="flex items-center justify-between gap-4 rounded-2xl border border-white/8 bg-slate-950/70 px-4 py-3">
					<span>
						<span className="block text-sm font-bold text-slate-200">Delete violating messages</span>
						<span className="mt-1 block text-xs font-semibold text-slate-500">Logs still send when deletion is disabled.</span>
					</span>
					<input
						className="size-5 accent-orange-300"
						type="checkbox"
						checked={form.deleteMessages}
						onChange={(event) => setForm((current) => ({ ...current, deleteMessages: event.target.checked }))}
					/>
				</label>
			</div>

			<button
				className="mt-6 inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(135deg,var(--jasper-orange),var(--jasper-orange-strong))] px-5 text-sm font-black text-slate-950 shadow-[0_18px_36px_rgba(243,165,69,0.25)] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
				type="button"
				disabled={saving}
				onClick={() => void save()}
			>
				{saving ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Save aria-hidden className="size-4" />}
				{saving ? 'Saving' : 'Save settings'}
			</button>
		</section>
	);
}

function StatusMessage({ message }: { message: { severity: 'success' | 'error'; text: string } }) {
	return (
		<p
			className={
				message.severity === 'success'
					? 'mt-5 rounded-2xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm font-semibold text-emerald-200'
					: 'mt-5 rounded-2xl border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm font-semibold text-red-200'
			}
		>
			{message.text}
		</p>
	);
}
