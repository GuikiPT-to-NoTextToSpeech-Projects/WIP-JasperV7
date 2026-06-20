import { BookOpen, Bot, LayoutDashboard, Terminal } from 'lucide-react';
import Link from 'next/link';
import { SignInButton } from '@/components/SignInButton';
import { getDashboardConfigStatus } from '@/lib/config';

const quickInstall = `pnpm install
pnpm db:migrate
pnpm dev
pnpm dashboard:dev`;

export default function HomePage() {
  const config = getDashboardConfigStatus();

  return (
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <section className="w-full max-w-4xl rounded-[30px] border border-white/10 bg-[linear-gradient(135deg,rgba(15,26,42,0.94),rgba(8,17,30,0.9))] p-6 shadow-[0_35px_90px_rgba(0,0,0,0.35)] sm:p-8">
        <div className="flex flex-col gap-7 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-2xl">
            <div className="grid size-14 place-items-center rounded-[20px] bg-orange-300 text-slate-950">
              <Bot aria-hidden className="size-7" />
            </div>
            <p className="mt-5 text-[0.72rem] font-black uppercase tracking-[0.28em] text-orange-100/85">JasperV7 dashboard</p>
            <h1 className="mt-2 text-4xl font-black text-white sm:text-5xl">Manage Jasper from Discord OAuth.</h1>
            <p className="mt-4 text-base leading-8 text-slate-300">
              Sign in to choose a guild, configure plugins, edit staff tags, and open the install and command docs inside the dashboard.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <SignInButton disabled={!config.canStartOAuth} />
              <Link
                className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-white/12 bg-white/5 px-4 text-sm font-black text-white transition hover:border-orange-300/40 hover:bg-orange-300/10"
                href="/login?next=/guilds/docs"
              >
                <BookOpen aria-hidden className="size-4" />
                Open docs
              </Link>
            </div>
            {!config.canStartOAuth ? (
              <p className="mt-5 rounded-2xl border border-orange-300/20 bg-orange-300/10 px-4 py-3 text-sm font-semibold text-orange-100">
                Discord OAuth is not configured yet. Set the dashboard environment variables, then restart the dashboard.
              </p>
            ) : null}
          </div>

          <div className="w-full rounded-[24px] border border-white/10 bg-slate-950/60 p-4 lg:max-w-sm">
            <div className="mb-3 flex items-center gap-2 text-sm font-black text-white">
              <Terminal aria-hidden className="size-4 text-emerald-200" />
              Quick local start
            </div>
            <pre className="overflow-x-auto whitespace-pre-wrap rounded-2xl border border-white/10 bg-slate-950 px-3 py-3 text-sm leading-6 text-emerald-100">
              <code>{quickInstall}</code>
            </pre>
            <Link
              className="mt-4 inline-flex h-10 items-center gap-2 rounded-2xl bg-white/8 px-3 text-sm font-black text-white transition hover:bg-white/12"
              href={config.canStartOAuth ? '/guilds' : '/login'}
            >
              <LayoutDashboard aria-hidden className="size-4" />
              Dashboard
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
