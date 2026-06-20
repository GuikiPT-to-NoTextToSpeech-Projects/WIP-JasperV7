import type { Metadata } from 'next';
import { Manrope, Sora } from 'next/font/google';
import { Providers } from '@/components/Providers';
import './globals.css';

const manrope = Manrope({
	subsets: ['latin'],
	variable: '--font-sans'
});

const sora = Sora({
	subsets: ['latin'],
	variable: '--font-display'
});

export const metadata: Metadata = {
	title: 'Jasper Bot Guide and Dashboard',
	description: 'Install, configure, and manage Jasper from the web dashboard.'
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
	return (
		<html lang="en" suppressHydrationWarning>
			<body className={`${manrope.variable} ${sora.variable} min-h-screen text-slate-100 antialiased`} suppressHydrationWarning>
				<Providers>{children}</Providers>
			</body>
		</html>
	);
}
