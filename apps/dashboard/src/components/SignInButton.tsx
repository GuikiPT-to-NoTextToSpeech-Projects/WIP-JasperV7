'use client';

import { LogIn } from 'lucide-react';
import { signIn } from 'next-auth/react';

interface SignInButtonProps {
	disabled?: boolean;
	callbackUrl?: string;
}

export function SignInButton({ disabled = false, callbackUrl = '/guilds' }: SignInButtonProps) {
	return (
		<button
			className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-orange-300 px-4 text-sm font-black text-slate-950 transition hover:bg-orange-200 disabled:cursor-not-allowed disabled:opacity-60"
			type="button"
			disabled={disabled}
			onClick={() => void signIn('discord', { callbackUrl })}
		>
			<LogIn aria-hidden className="size-4" />
			Sign in with Discord
		</button>
	);
}
