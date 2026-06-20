import { Route } from '@sapphire/plugin-api';
import { authenticateDashboardRequest, isRecord, requireDashboardGuildAccess, serializeDashboardGuildDetail } from '../../../../lib/dashboardApi';

export class UserRoute extends Route {
	public override async run(request: Route.Request, response: Route.Response) {
		const actor = authenticateDashboardRequest(request, response);
		if (!actor) return;

		const access = await requireDashboardGuildAccess(this.container, actor, request.params.guildId, response);
		if (!access) return;

		const body = await request.readBodyJson();
		const parsed = parseSettingsBody(body);
		if (!parsed.ok) {
			response.badRequest({ error: parsed.error });
			return;
		}

		if (parsed.value.bot) {
			try {
				await updateBotProfile(access.guild, this.container.client.user, parsed.value.bot);
			} catch {
				response.badRequest({ error: 'Could not update the bot profile for this server.' });
				return;
			}
		}

		if (parsed.value.prefix !== undefined)
			await this.container.services.guildConfig!.config.setPrefix(request.params.guildId, parsed.value.prefix);

		void this.container.services.core?.audit.record({
			guildId: request.params.guildId,
			actorId: actor.userId,
			action: 'dashboard.guild.updateSettings',
			targetType: 'guild',
			targetId: request.params.guildId,
			metadata: {
				prefixChanged: parsed.value.prefix !== undefined,
				botProfileChanged: Boolean(parsed.value.bot)
			}
		});

		response.json({ guild: await serializeDashboardGuildDetail(this.container, access) });
	}
}

interface SettingsUpdate {
	prefix?: string | null;
	bot?: {
		nickname?: string | null;
		avatar?: string | null;
		banner?: string | null;
	};
}

type ParseResult = { ok: true; value: SettingsUpdate } | { ok: false; error: string };

function parseSettingsBody(body: unknown): ParseResult {
	if (!isRecord(body)) return { ok: false, error: 'Expected a settings object.' };

	const value: SettingsUpdate = {};

	if ('prefix' in body) {
		if (!isValidPrefix(body.prefix)) return { ok: false, error: 'Prefix must be 1 to 16 characters or empty.' };
		value.prefix = body.prefix;
	}

	if ('bot' in body) {
		if (!isRecord(body.bot)) return { ok: false, error: 'Bot profile settings are invalid.' };
		const bot: NonNullable<SettingsUpdate['bot']> = {};

		if ('nickname' in body.bot) {
			if (!isValidNickname(body.bot.nickname)) return { ok: false, error: 'Bot nickname must be 1 to 32 characters or empty.' };
			bot.nickname = body.bot.nickname === null ? null : body.bot.nickname.trim() || null;
		}

		if ('avatar' in body.bot) {
			if (!isValidImagePayload(body.bot.avatar)) return { ok: false, error: 'Bot avatar must be a valid image.' };
			bot.avatar = body.bot.avatar;
		}

		if ('banner' in body.bot) {
			if (!isValidImagePayload(body.bot.banner)) return { ok: false, error: 'Bot banner must be a valid image.' };
			bot.banner = body.bot.banner;
		}

		value.bot = bot;
	}

	if ('roles' in body || 'channels' in body || 'users' in body) {
		return { ok: false, error: 'Shared access buckets are no longer configurable from the dashboard. Use plugin permissions instead.' };
	}

	return { ok: true, value };
}

async function updateBotProfile(
	guild: {
		members: {
			me: { setNickname(nickname: string | null, reason?: string): Promise<unknown> } | null;
			fetchMe(): Promise<{ setNickname(nickname: string | null, reason?: string): Promise<unknown> }>;
		};
	},
	botUser: { setAvatar(avatar: string | null): Promise<unknown>; setBanner(banner: string | null): Promise<unknown> } | null,
	bot: NonNullable<SettingsUpdate['bot']>
) {
	if (bot.nickname !== undefined) {
		const member = guild.members.me ?? (await guild.members.fetchMe());
		await member.setNickname(bot.nickname, 'Updated from Jasper dashboard');
	}

	if ((bot.avatar !== undefined || bot.banner !== undefined) && !botUser) throw new Error('Bot user unavailable.');
	if (bot.avatar !== undefined) await botUser!.setAvatar(bot.avatar);
	if (bot.banner !== undefined) await botUser!.setBanner(bot.banner);
}

function isValidPrefix(value: unknown): value is string | null {
	return value === null || (typeof value === 'string' && value.trim().length >= 1 && value.trim().length <= 16);
}

function isValidNickname(value: unknown): value is string | null {
	return value === null || (typeof value === 'string' && (value.trim().length === 0 || value.trim().length <= 32));
}

function isValidImagePayload(value: unknown): value is string | null {
	if (value === null) return true;
	if (typeof value !== 'string') return false;
	if (value.length > 12_000_000) return false;
	return /^data:image\/(?:png|jpe?g|webp|gif);base64,[a-z0-9+/]+=*$/i.test(value);
}
