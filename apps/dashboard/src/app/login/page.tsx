import { ArrowLeft, LogIn } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SignInButton } from '@/components/SignInButton';
import { getDashboardConfigStatus } from '@/lib/config';
import { getDashboardSession } from '@/lib/jasper';

interface LoginPageProps {
	searchParams: Promise<{ error?: string; next?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
	const config = getDashboardConfigStatus();
	const [session, params] = await Promise.all([config.canStartOAuth ? getDashboardSession() : null, searchParams]);
	const nextPath = getSafeNextPath(params.next);
	if (session?.user?.id) redirect(nextPath);
	const hasOAuthError = params.error === 'OAuthSignin';

	return (
		<main className="grid min-h-screen place-items-center px-4 py-10">
			<section className="w-full max-w-xl rounded-lg border border-slate-800 bg-slate-950/75 p-6 shadow-2xl shadow-black/30 sm:p-8">
				<Link className="mb-6 inline-flex items-center gap-2 text-sm font-bold text-slate-300 transition hover:text-white" href="/">
					<ArrowLeft aria-hidden className="size-4" />
					Dashboard home
				</Link>
				<div className="grid size-12 place-items-center rounded-lg bg-orange-300 text-slate-950">
					<LogIn aria-hidden className="size-6" />
				</div>
				<h1 className="mt-6 text-3xl font-black text-white">Jasper Dashboard</h1>
				<p className="mt-2 text-slate-300">Sign in with Discord to choose a server, configure plugin access, and update Jasper settings.</p>

				{!config.canStartOAuth || hasOAuthError ? (
					<p className="mt-5 rounded-md border border-orange-300/20 bg-orange-300/10 px-3 py-2 text-sm font-semibold text-orange-100">
						Discord sign-in is temporarily unavailable. Please try again later.
					</p>
				) : null}

				<div className="mt-6">
					<SignInButton disabled={!config.canStartOAuth} callbackUrl={nextPath} />
				</div>
				<p className="mt-5 text-sm leading-6 text-slate-400">
					The install guide, Discord app setup, plugin docs, and command reference are available from the dashboard after sign-in.
				</p>
			</section>
		</main>
	);
}

function getSafeNextPath(next?: string) {
	if (!next?.startsWith('/guilds')) return '/guilds';
	return next;
}
