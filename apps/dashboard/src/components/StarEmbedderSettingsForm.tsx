'use client';

import { Loader2, Save } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { DashboardChannel, StarEmbedderBlacklistEntry, StarEmbedderSettings } from '@/lib/types';

interface StarEmbedderSettingsFormProps {
	guildId: string;
	channels: DashboardChannel[];
	settings: StarEmbedderSettings;
	blacklist?: StarEmbedderBlacklistEntry[];
}

export function StarEmbedderSettingsForm({ guildId, channels, settings, blacklist }: StarEmbedderSettingsFormProps) {
	const router = useRouter();
	const selectableChannels = channels.filter((channel) => channel.selectable);
	const blacklistEntries = blacklist ?? [];
	const [form, setForm] = useState({
		skullboardChannelId: settings.skullboardChannelId ?? '',
		skullThreshold: String(settings.skullThreshold ?? 3),
		skullEmoji: settings.skullEmoji ?? '💀'
	});
	const [saving, setSaving] = useState(false);
	const [message, setMessage] = useState<{ severity: 'success' | 'error'; text: string } | null>(null);

	async function save() {
		setSaving(true);
		setMessage(null);

		const response = await fetch(`/api/jasper/dashboard/guilds/${guildId}/plugins/star-embedder/settings`, {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({
				skullboardChannelId: form.skullboardChannelId || null,
				skullThreshold: Number(form.skullThreshold),
				skullEmoji: form.skullEmoji
			})
		});

		setSaving(false);
		if (!response.ok) {
			const payload = (await response.json().catch(() => null)) as { error?: string } | null;
			setMessage({ severity: 'error', text: payload?.error ?? 'Unable to save StarEmbedder settings.' });
			return;
		}

		setMessage({ severity: 'success', text: 'StarEmbedder settings saved.' });
		router.refresh();
	}

	return (
		<section className="rounded-[30px] border border-white/10 bg-[linear-gradient(180deg,rgba(10,20,34,0.9),rgba(7,17,31,0.92))] p-6 shadow-[0_30px_80px_rgba(0,0,0,0.3)] sm:p-7">
			<div>
				<p className="text-[0.68rem] font-black uppercase tracking-[0.22em] text-orange-100/80">Skullboard config</p>
				<h2 className="mt-2 text-2xl font-black text-white">StarEmbedder settings</h2>
				<p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
					Configure reaction tracking and where rendered messages are reposted.
				</p>
			</div>

			{message ? <StatusMessage message={message} /> : null}

			<div className="mt-6 grid gap-4 rounded-[24px] border border-white/8 bg-white/4 p-4 sm:p-5">
				<label className="grid gap-2">
					<span className="text-sm font-bold text-slate-200">Skullboard channel</span>
					<select
						className="h-12 rounded-2xl border border-white/10 bg-slate-950 px-4 text-sm font-semibold text-white outline-none transition focus:border-orange-300 focus:ring-2 focus:ring-orange-300/20"
						value={form.skullboardChannelId}
						onChange={(event) => setForm((current) => ({ ...current, skullboardChannelId: event.target.value }))}
					>
						<option value="">Not set</option>
						{selectableChannels.map((channel) => (
							<option key={channel.id} value={channel.id}>
								#{channel.name}
							</option>
						))}
					</select>
				</label>

				<div className="grid gap-4 sm:grid-cols-2">
					<label className="grid gap-2">
						<span className="text-sm font-bold text-slate-200">Reaction threshold</span>
						<input
							className="h-12 rounded-2xl border border-white/10 bg-slate-950 px-4 text-sm font-semibold text-white outline-none transition focus:border-orange-300 focus:ring-2 focus:ring-orange-300/20"
							min={1}
							max={100}
							type="number"
							value={form.skullThreshold}
							onChange={(event) => setForm((current) => ({ ...current, skullThreshold: event.target.value }))}
						/>
					</label>
					<label className="grid gap-2">
						<span className="text-sm font-bold text-slate-200">Tracked emoji</span>
						<input
							className="h-12 rounded-2xl border border-white/10 bg-slate-950 px-4 text-sm font-semibold text-white outline-none transition focus:border-orange-300 focus:ring-2 focus:ring-orange-300/20"
							maxLength={128}
							value={form.skullEmoji}
							onChange={(event) => setForm((current) => ({ ...current, skullEmoji: event.target.value }))}
						/>
					</label>
				</div>
			</div>

			<div className="mt-5 rounded-[24px] border border-white/8 bg-white/4 p-4 text-sm text-slate-300 sm:p-5">
				<p className="font-bold text-slate-100">Blacklisted entries</p>
				<p className="mt-2 text-slate-400">
					{blacklistEntries.length
						? `${blacklistEntries.length} entries configured from /skullboard.`
						: 'No channels or categories are blacklisted.'}
				</p>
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
