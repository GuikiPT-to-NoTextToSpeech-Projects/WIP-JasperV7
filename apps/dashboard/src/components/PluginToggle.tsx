'use client';

import { Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

interface PluginToggleProps {
	guildId: string;
	pluginId: string;
	enabled: boolean;
}

export function PluginToggle({ guildId, pluginId, enabled }: PluginToggleProps) {
	const router = useRouter();
	const [checked, setChecked] = useState(enabled);
	const [saving, setSaving] = useState(false);

	async function update(nextEnabled: boolean) {
		setSaving(true);
		setChecked(nextEnabled);

		const response = await fetch(`/api/jasper/dashboard/guilds/${guildId}/plugins/${pluginId}`, {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ enabled: nextEnabled })
		});

		setSaving(false);
		if (!response.ok) {
			setChecked(!nextEnabled);
			return;
		}

		router.refresh();
	}

	return (
		<button
			aria-label={checked ? 'Disable plugin for this guild' : 'Enable plugin for this guild'}
			aria-checked={checked}
			className="inline-flex items-center gap-3 rounded-md border border-slate-700 bg-slate-900/70 px-3 py-2 text-sm font-bold text-slate-100 transition hover:border-orange-300/60 disabled:cursor-not-allowed disabled:opacity-60"
			disabled={saving}
			role="switch"
			type="button"
			onClick={() => void update(!checked)}
		>
			<span className={checked ? 'relative h-5 w-9 rounded-full bg-orange-300' : 'relative h-5 w-9 rounded-full bg-slate-700'}>
				<span
					className={
						checked
							? 'absolute right-0.5 top-0.5 size-4 rounded-full bg-slate-950 transition'
							: 'absolute left-0.5 top-0.5 size-4 rounded-full bg-slate-300 transition'
					}
				/>
			</span>
			{saving ? <Loader2 aria-hidden className="size-4 animate-spin" /> : null}
			{checked ? 'Enabled' : 'Disabled'}
		</button>
	);
}
