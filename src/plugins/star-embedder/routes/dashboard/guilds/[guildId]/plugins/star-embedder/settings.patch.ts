import { Route } from '@sapphire/plugin-api';
import { authenticateDashboardRequest, isRecord, isSnowflake, requireDashboardPluginAccess } from '../../../../../../../core/lib/dashboardApi';
import type { GuildStarEmbedderSettings } from '../../../../../../database/schema';
import type { StarEmbedderSettingKey } from '../../../../../../services/SkullboardService';

export class UserRoute extends Route {
	public override async run(request: Route.Request, response: Route.Response) {
		const actor = authenticateDashboardRequest(request, response);
		if (!actor) return;

		const access = await requireDashboardPluginAccess(this.container, actor, request.params.guildId, response, 'star-embedder', 'write');
		if (!access) return;

		const updates = validateStarEmbedderSettingsUpdate(await request.readBodyJson());
		if (!updates.ok) {
			response.badRequest({ error: updates.error });
			return;
		}

		const skullboard = this.container.services.starEmbedder!.skullboard;
		const settings = await skullboard.updateSettings(request.params.guildId, updates.value);
		const blacklist = await skullboard.listBlacklist(request.params.guildId);
		void this.container.services.core?.audit.record({
			guildId: request.params.guildId,
			actorId: actor.userId,
			action: 'dashboard.star-embedder.settings.update',
			targetType: 'plugin',
			targetId: 'star-embedder',
			metadata: { keys: Object.keys(updates.value) }
		});

		response.json({ settings, blacklist });
	}
}

function validateStarEmbedderSettingsUpdate(
	body: unknown
): { ok: true; value: Partial<Pick<GuildStarEmbedderSettings, StarEmbedderSettingKey>> } | { ok: false; error: string } {
	if (!isRecord(body)) return { ok: false, error: 'Expected a JSON object.' };

	const updates: Partial<Pick<GuildStarEmbedderSettings, StarEmbedderSettingKey>> = {};
	if ('skullboardChannelId' in body) {
		const value = body.skullboardChannelId;
		if (value === null || value === '') updates.skullboardChannelId = null;
		else if (isSnowflake(value)) updates.skullboardChannelId = value;
		else return { ok: false, error: 'skullboardChannelId must be a Discord channel id or null.' };
	}

	if ('skullThreshold' in body) {
		const value = body.skullThreshold;
		if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 100) {
			return { ok: false, error: 'skullThreshold must be an integer between 1 and 100.' };
		}
		updates.skullThreshold = value;
	}

	if ('skullEmoji' in body) {
		const value = body.skullEmoji;
		if (typeof value !== 'string' || value.trim().length === 0 || value.length > 128) {
			return { ok: false, error: 'skullEmoji must be text between 1 and 128 characters.' };
		}
		updates.skullEmoji = value.trim();
	}

	if (Object.keys(updates).length === 0) return { ok: false, error: 'No supported settings were provided.' };
	return { ok: true, value: updates };
}
