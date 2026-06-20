'use client';

import { Bot, Check, ImageUp, Loader2, Save, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import type { DashboardGuild } from '@/lib/types';

interface GuildSettingsFormProps {
	guild: DashboardGuild;
}

export function GuildSettingsForm({ guild }: GuildSettingsFormProps) {
	const router = useRouter();
	const settings = guild.settings ?? { prefix: null, defaultPrefix: '!', effectivePrefix: '!' };
	const [prefix, setPrefix] = useState(settings.prefix ?? '');
	const [botNickname, setBotNickname] = useState(guild.bot?.nickname ?? '');
	const [botAvatar, setBotAvatar] = useState<string | null | undefined>(undefined);
	const [botBanner, setBotBanner] = useState<string | null | undefined>(undefined);
	const [saving, setSaving] = useState(false);
	const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

	const baseBotName = guild.bot?.name ?? 'Jasper';
	const previewAvatar = botAvatar === undefined ? (guild.bot?.avatarUrl ?? null) : botAvatar;
	const previewBanner = botBanner === undefined ? (guild.bot?.bannerUrl ?? null) : botBanner;
	const previewName = botNickname.trim() || guild.bot?.displayName || baseBotName;

	async function saveSettings() {
		setSaving(true);
		setMessage(null);

		const response = await fetch(`/api/jasper/dashboard/guilds/${guild.id}/settings`, {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({
				prefix: prefix.trim() || null,
				bot: {
					nickname: botNickname.trim() || null,
					...(botAvatar !== undefined ? { avatar: botAvatar } : {}),
					...(botBanner !== undefined ? { banner: botBanner } : {})
				}
			})
		});

		setSaving(false);
		if (!response.ok) {
			setMessage({ tone: 'error', text: 'Could not save these settings. Check the values and try again.' });
			return;
		}

		setBotAvatar(undefined);
		setBotBanner(undefined);
		setMessage({ tone: 'success', text: 'Settings saved.' });
		router.refresh();
	}

	return (
		<div className="grid gap-6">
			<section className="relative overflow-hidden rounded-[30px] border border-white/10 bg-[linear-gradient(140deg,rgba(11,22,37,0.94),rgba(7,17,31,0.92))] shadow-[0_35px_90px_rgba(0,0,0,0.32)]">
				<div className="absolute left-0 top-0 h-40 w-40 rounded-full bg-orange-300/12 blur-3xl" />
				<div className="grid gap-0 xl:grid-cols-[minmax(0,1fr)_24rem]">
					<div className="relative p-6 sm:p-7">
						<div>
							<SectionHeading icon={<Bot aria-hidden className="size-5" />} title="Server profile" eyebrow="Jasper in this server" />
						</div>

						<div className="mt-6 rounded-[24px] border border-white/8 bg-white/4 p-4 sm:p-5">
							<div className="grid gap-4 sm:grid-cols-2">
								<TextField
									label="Command prefix"
									value={prefix}
									maxLength={16}
									placeholder={settings.defaultPrefix}
									onChange={setPrefix}
								/>
								<TextField
									label="Bot server name"
									value={botNickname}
									maxLength={32}
									placeholder={baseBotName}
									onChange={setBotNickname}
								/>
							</div>
							<div className="mt-5 grid gap-4 md:grid-cols-2">
								<ImageField
									label="Bot avatar"
									currentUrl={guild.bot?.avatarUrl ?? null}
									nextValue={botAvatar}
									onChange={setBotAvatar}
								/>
								<ImageField
									label="Bot banner"
									currentUrl={guild.bot?.bannerUrl ?? null}
									nextValue={botBanner}
									onChange={setBotBanner}
									wide
								/>
							</div>
							<p className="mt-5 rounded-2xl border border-white/8 bg-slate-950/45 px-4 py-3 text-sm font-semibold text-slate-300">
								Leave the prefix blank to keep <span className="text-white">{settings.defaultPrefix}</span>. Image uploads stay in
								preview until you save.
							</p>
						</div>
					</div>

					<div className="relative border-t border-white/8 bg-[linear-gradient(180deg,rgba(243,165,69,0.12),rgba(10,20,34,0.88)_22%,rgba(7,17,31,0.96))] p-6 sm:p-7 xl:border-l xl:border-t-0">
						<div className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent xl:left-0 xl:right-auto xl:inset-y-8 xl:top-auto xl:h-auto xl:w-px xl:bg-gradient-to-b" />
						<div className="overflow-hidden rounded-[24px] border border-white/10 bg-[linear-gradient(180deg,rgba(6,12,22,0.72),rgba(6,12,22,0.98))] shadow-[0_24px_60px_rgba(0,0,0,0.28)]">
							<div
								className="h-36 bg-slate-900 bg-cover bg-center"
								style={
									previewBanner
										? {
												backgroundImage: `linear-gradient(120deg, rgba(6, 12, 22, 0.1), rgba(6, 12, 22, 0.72)), url(${previewBanner})`
											}
										: {
												backgroundImage:
													'linear-gradient(135deg, rgba(243, 165, 69, 0.9), rgba(68, 129, 255, 0.55), rgba(7, 17, 31, 0.92))'
											}
								}
							/>
							<div className="px-5 pb-5">
								<div className="-mt-10 flex items-end gap-3">
									{previewAvatar ? (
										<img
											className="size-20 rounded-[20px] border-4 border-slate-950 object-cover shadow-[0_18px_36px_rgba(0,0,0,0.38)]"
											src={previewAvatar}
											alt=""
										/>
									) : (
										<div className="grid size-20 place-items-center rounded-[20px] border-4 border-slate-950 bg-[linear-gradient(135deg,var(--jasper-orange),var(--jasper-orange-strong))] text-3xl font-black text-slate-950 shadow-[0_18px_36px_rgba(243,165,69,0.28)]">
											J
										</div>
									)}
									<div className="min-w-0 pb-1">
										<p className="truncate text-2xl font-black text-white">{previewName}</p>
										{previewName !== baseBotName ? <p className="text-sm font-semibold text-slate-400">{baseBotName}</p> : null}
									</div>
								</div>

								<p className="mt-5 text-sm leading-6 text-slate-400">
									Members will see this nickname, avatar, and banner after you save the changes for {guild.name}.
								</p>
							</div>
						</div>
					</div>
				</div>
			</section>

			<div className="sticky bottom-4 z-10 flex flex-col gap-3 rounded-[24px] border border-white/10 bg-[linear-gradient(135deg,rgba(7,17,31,0.88),rgba(13,24,38,0.94))] p-4 shadow-[0_26px_80px_rgba(0,0,0,0.42)] backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between">
				<div>
					<p className="text-[0.68rem] font-black uppercase tracking-[0.22em] text-slate-500">Deployment</p>
					{message ? (
						<StatusMessage tone={message.tone}>{message.text}</StatusMessage>
					) : (
						<p className="mt-1 text-sm font-semibold text-slate-300">Changes apply to this server as soon as they save.</p>
					)}
				</div>
				<button
					className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-[linear-gradient(135deg,var(--jasper-orange),var(--jasper-orange-strong))] px-5 text-sm font-black text-slate-950 shadow-[0_18px_36px_rgba(243,165,69,0.25)] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
					type="button"
					disabled={saving}
					onClick={() => void saveSettings()}
				>
					{saving ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Save aria-hidden className="size-4" />}
					{saving ? 'Saving' : 'Save changes'}
				</button>
			</div>
		</div>
	);
}

function SectionHeading({ icon, eyebrow, title }: { icon: ReactNode; eyebrow: string; title: string }) {
	return (
		<div className="flex items-center gap-3">
			<div className="grid size-11 place-items-center rounded-2xl border border-orange-300/25 bg-orange-300/10 text-orange-200 shadow-[0_10px_30px_rgba(243,165,69,0.12)]">
				{icon}
			</div>
			<div>
				<p className="text-[0.68rem] font-black uppercase tracking-[0.22em] text-orange-200/80">{eyebrow}</p>
				<h2 className="text-2xl font-black text-white">{title}</h2>
			</div>
		</div>
	);
}

function TextField({
	label,
	value,
	placeholder,
	maxLength,
	onChange
}: {
	label: string;
	value: string;
	placeholder?: string;
	maxLength?: number;
	onChange: (value: string) => void;
}) {
	return (
		<label className="grid gap-2">
			<span className="text-sm font-bold text-slate-200">{label}</span>
			<input
				className="h-12 rounded-2xl border border-white/10 bg-slate-950/80 px-4 text-sm font-semibold text-white outline-none transition placeholder:text-slate-600 focus:border-orange-300 focus:ring-2 focus:ring-orange-300/20"
				maxLength={maxLength}
				placeholder={placeholder}
				value={value}
				onChange={(event) => onChange(event.target.value)}
			/>
		</label>
	);
}

function ImageField({
	label,
	currentUrl,
	nextValue,
	onChange,
	wide = false
}: {
	label: string;
	currentUrl: string | null;
	nextValue: string | null | undefined;
	onChange: (value: string | null | undefined) => void;
	wide?: boolean;
}) {
	const previewUrl = nextValue === undefined ? currentUrl : nextValue;

	return (
		<div className="grid gap-2">
			<span className="text-sm font-bold text-slate-200">{label}</span>
			<label
				className={`group relative grid cursor-pointer place-items-center overflow-hidden rounded-[22px] border border-dashed border-white/12 bg-slate-950/80 transition hover:border-orange-300/60 ${
					wide ? 'h-32' : 'h-28'
				}`}
			>
				{previewUrl ? <img className="absolute inset-0 size-full object-cover opacity-80" src={previewUrl} alt="" /> : null}
				<span className="relative z-10 inline-flex items-center gap-2 rounded-full border border-white/10 bg-slate-950/82 px-3 py-2 text-xs font-black text-slate-100 shadow-lg shadow-black/30">
					<ImageUp aria-hidden className="size-4 text-orange-200" />
					Upload image
				</span>
				<input
					className="sr-only"
					accept="image/png,image/jpeg,image/webp,image/gif"
					type="file"
					onChange={(event) => {
						const file = event.target.files?.[0];
						if (!file) return;
						void fileToDataUrl(file).then(onChange);
					}}
				/>
			</label>
			{nextValue !== undefined ? (
				<button
					className="inline-flex w-fit items-center gap-1.5 text-xs font-bold text-slate-400 transition hover:text-orange-200"
					type="button"
					onClick={() => onChange(undefined)}
				>
					<X aria-hidden className="size-3.5" />
					Reset upload
				</button>
			) : null}
		</div>
	);
}

function StatusMessage({ tone, children }: { tone: 'success' | 'error'; children: ReactNode }) {
	return (
		<p
			className={
				tone === 'success'
					? 'mt-1 inline-flex items-center gap-2 text-sm font-bold text-emerald-200'
					: 'mt-1 inline-flex items-center gap-2 text-sm font-bold text-red-200'
			}
		>
			{tone === 'success' ? <Check aria-hidden className="size-4" /> : <X aria-hidden className="size-4" />}
			{children}
		</p>
	);
}

function fileToDataUrl(file: File) {
	return new Promise<string>((resolve, reject) => {
		const reader = new FileReader();
		reader.addEventListener('load', () => resolve(String(reader.result)));
		reader.addEventListener('error', () => reject(reader.error));
		reader.readAsDataURL(file);
	});
}
