import { ArrowRight, BookOpen, LayoutDashboard, ShieldCheck, UsersRound } from 'lucide-react';
import Link from 'next/link';
import { GuildAvatar } from '@/components/GuildDashboardLayout';
import { JasperApiErrorState } from '@/components/JasperApiErrorState';
import { LogoutButton } from '@/components/LogoutButton';
import { fetchJasper, isJasperApiError } from '@/lib/jasper';
import type { DashboardGuildsResponse } from '@/lib/types';

export default async function GuildsPage() {
	let guilds: DashboardGuildsResponse['guilds'];
	try {
		({ guilds } = await fetchJasper<DashboardGuildsResponse>('/dashboard/guilds'));
	} catch (error) {
		if (isJasperApiError(error)) return <JasperApiErrorState error={error} retryHref="/guilds" />;
		throw error;
	}

	return (
		<main className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
			<header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
				<div className="flex items-center gap-4">
					<div className="grid size-12 place-items-center rounded-lg bg-orange-300 text-slate-950">
						<LayoutDashboard aria-hidden className="size-6" />
					</div>
					<div>
						<h1 className="text-3xl font-black tracking-normal text-white">Guilds</h1>
						<p className="mt-1 text-sm text-slate-300">Choose a server to manage Jasper settings and plugins.</p>
					</div>
				</div>
				<div className="flex flex-wrap items-center gap-2">
					<Link
						className="inline-flex h-10 items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 text-sm font-black text-white transition hover:border-orange-300/40 hover:bg-orange-300/10"
						href="/guilds/docs"
					>
						<BookOpen aria-hidden className="size-4" />
						Docs
					</Link>
					<LogoutButton />
				</div>
			</header>

			{guilds.length === 0 ? (
				<section className="rounded-lg border border-slate-800 bg-slate-950/55 p-6 text-slate-300 shadow-xl shadow-black/20">
					No manageable servers were returned by Jasper.
				</section>
			) : (
				<div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
					{guilds.map((guild) => (
						<a
							key={guild.id}
							className="group flex min-h-44 flex-col justify-between rounded-lg border border-slate-800 bg-slate-950/55 p-5 shadow-xl shadow-black/20 transition hover:-translate-y-0.5 hover:border-orange-300/60 hover:bg-slate-950/75"
							href={`/guilds/${guild.id}/plugins`}
						>
							<div className="flex items-center gap-4">
								<GuildAvatar guild={guild} />
								<div className="min-w-0">
									<h2 className="truncate text-lg font-black text-white">{guild.name}</h2>
									<p className="mt-1 inline-flex items-center gap-1.5 text-sm text-slate-400">
										<UsersRound aria-hidden className="size-4" />
										{guild.memberCount.toLocaleString('en-US')} members
									</p>
								</div>
							</div>

							<div className="mt-6 flex items-center justify-between gap-3">
								<span className="inline-flex items-center gap-1.5 rounded-full bg-orange-300 px-3 py-1.5 text-xs font-black text-slate-950">
									<ShieldCheck aria-hidden className="size-3.5" />
									{guild.permissions.canManageDashboard ? 'Manage Server' : 'Open Plugin'}
								</span>
								<ArrowRight aria-hidden className="size-5 text-orange-300 transition group-hover:translate-x-1" />
							</div>
						</a>
					))}
				</div>
			)}
		</main>
	);
}
