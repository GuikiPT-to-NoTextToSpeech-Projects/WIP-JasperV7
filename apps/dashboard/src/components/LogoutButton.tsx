'use client';

import { LogOut } from 'lucide-react';
import { signOut } from 'next-auth/react';

export function LogoutButton() {
	return (
		<button
			className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-orange-300/30 px-3 text-sm font-black text-orange-200 transition hover:border-orange-300/70 hover:bg-orange-300/10"
			type="button"
			onClick={() => void signOut({ callbackUrl: '/login' })}
		>
			<LogOut aria-hidden className="size-4" />
			Sign out
		</button>
	);
}
