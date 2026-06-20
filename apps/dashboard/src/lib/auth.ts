import type { NextAuthOptions } from 'next-auth';
import DiscordProvider from 'next-auth/providers/discord';

export const authOptions: NextAuthOptions = {
	providers: [
		DiscordProvider({
			clientId: process.env.DISCORD_CLIENT_ID ?? '',
			clientSecret: process.env.DISCORD_CLIENT_SECRET ?? '',
			authorization: { params: { scope: 'identify guilds' } }
		})
	],
	callbacks: {
		jwt({ token, profile }) {
			const discordProfile = profile as { id?: unknown } | undefined;
			if (typeof discordProfile?.id === 'string') token.id = discordProfile.id;
			return token;
		},
		session({ session, token }) {
			if (session.user && typeof token.id === 'string') session.user.id = token.id;
			return session;
		}
	},
	pages: {
		signIn: '/login'
	},
	session: {
		strategy: 'jwt'
	}
};
