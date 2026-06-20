import { ArrowLeft, RefreshCw } from 'lucide-react';

interface JasperApiErrorLike {
	status?: number;
}

interface JasperApiErrorStateProps {
	error: JasperApiErrorLike;
	retryHref: string;
	backHref?: string;
	backLabel?: string;
}

export function JasperApiErrorState({ error, retryHref, backHref, backLabel = 'Back' }: JasperApiErrorStateProps) {
	const copy = getUserFacingCopy(error.status);

	return (
		<main className="mx-auto grid min-h-screen w-full max-w-3xl place-items-center px-4 py-10">
			<section className="w-full rounded-lg border border-slate-800 bg-slate-950/65 p-6 shadow-2xl shadow-black/30 sm:p-8">
				<h1 className="text-3xl font-black text-white">{copy.title}</h1>
				<p className="mt-2 text-slate-300">{copy.description}</p>
				<p className={copy.alertClassName}>{copy.alert}</p>
				<div className="mt-6 flex flex-wrap gap-3">
					{backHref ? (
						<a
							className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-slate-700 px-3 text-sm font-black text-slate-100 transition hover:border-orange-300/60 hover:bg-slate-900"
							href={backHref}
						>
							<ArrowLeft aria-hidden className="size-4" />
							{backLabel}
						</a>
					) : null}
					<a
						className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-orange-300 px-4 text-sm font-black text-slate-950 transition hover:bg-orange-200"
						href={retryHref}
					>
						<RefreshCw aria-hidden className="size-4" />
						Try again
					</a>
				</div>
			</section>
		</main>
	);
}

function getUserFacingCopy(status?: number) {
	if (status === 403) {
		return {
			title: 'You do not have access',
			description: 'This dashboard is only available to people with the right server permissions.',
			alert: 'Ask a server administrator to update your permissions, then try again.',
			alertClassName: 'mt-5 rounded-md border border-orange-300/20 bg-orange-300/10 px-3 py-2 text-sm font-semibold text-orange-100'
		};
	}

	if (status === 404) {
		return {
			title: 'Dashboard not found',
			description: 'This server or plugin is not available from your dashboard.',
			alert: 'Go back and choose another dashboard item.',
			alertClassName: 'mt-5 rounded-md border border-sky-300/20 bg-sky-300/10 px-3 py-2 text-sm font-semibold text-sky-100'
		};
	}

	return {
		title: 'Dashboard temporarily unavailable',
		description: 'Jasper could not load this dashboard data right now.',
		alert: 'Please try again in a moment.',
		alertClassName: 'mt-5 rounded-md border border-orange-300/20 bg-orange-300/10 px-3 py-2 text-sm font-semibold text-orange-100'
	};
}
