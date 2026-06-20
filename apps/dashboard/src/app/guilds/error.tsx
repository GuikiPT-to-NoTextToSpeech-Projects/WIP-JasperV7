'use client';

import { RefreshCw } from 'lucide-react';

interface GuildsErrorProps {
	error: Error & { digest?: string };
	reset: () => void;
}

export default function GuildsError({ reset }: GuildsErrorProps) {
	return (
		<main className="mx-auto grid min-h-screen w-full max-w-3xl place-items-center px-4 py-10">
			<section className="w-full rounded-lg border border-slate-800 bg-slate-950/65 p-6 shadow-2xl shadow-black/30 sm:p-8">
				<h1 className="text-3xl font-black text-white">Something went wrong</h1>
				<p className="mt-2 text-slate-300">Jasper could not load this dashboard view.</p>
				<p className="mt-5 rounded-md border border-orange-300/20 bg-orange-300/10 px-3 py-2 text-sm font-semibold text-orange-100">
					Please try again in a moment.
				</p>
				<button
					className="mt-6 inline-flex h-10 items-center justify-center gap-2 rounded-md bg-orange-300 px-4 text-sm font-black text-slate-950 transition hover:bg-orange-200"
					type="button"
					onClick={reset}
				>
					<RefreshCw aria-hidden className="size-4" />
					Try again
				</button>
			</section>
		</main>
	);
}
