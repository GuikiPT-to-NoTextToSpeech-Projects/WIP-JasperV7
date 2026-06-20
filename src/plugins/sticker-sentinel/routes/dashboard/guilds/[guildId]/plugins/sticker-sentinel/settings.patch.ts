import { Route } from '@sapphire/plugin-api';
import { authenticateDashboardRequest, isRecord, isSnowflake, requireDashboardPluginAccess } from '../../../../../../../core/lib/dashboardApi';
import type { GuildStickerSentinelSettings } from '../../../../../../database/schema';
import type { StickerSentinelSettingKey } from '../../../../../../services/StickerSentinelSettingsService';

export class UserRoute extends Route {
	public override async run(request: Route.Request, response: Route.Response) {
		const actor = authenticateDashboardRequest(request, response);
		if (!actor) return;

		const access = await requireDashboardPluginAccess(this.container, actor, request.params.guildId, response, 'sticker-sentinel', 'write');
		if (!access) return;

		const updates = validateStickerSentinelSettingsUpdate(await request.readBodyJson());
		if (!updates.ok) {
			response.badRequest({ error: updates.error });
			return;
		}

		const settings = await this.container.services.stickerSentinel!.settings.updateSettings(request.params.guildId, updates.value);
		void this.container.services.core?.audit.record({
			guildId: request.params.guildId,
			actorId: actor.userId,
			action: 'dashboard.sticker-sentinel.settings.update',
			targetType: 'plugin',
			targetId: 'sticker-sentinel',
			metadata: { keys: Object.keys(updates.value) }
		});

		response.json({ settings });
	}
}

function validateStickerSentinelSettingsUpdate(
	body: unknown
): { ok: true; value: Partial<Pick<GuildStickerSentinelSettings, StickerSentinelSettingKey>> } | { ok: false; error: string } {
	if (!isRecord(body)) return { ok: false, error: 'Expected a JSON object.' };

	const updates: Partial<Pick<GuildStickerSentinelSettings, StickerSentinelSettingKey>> = {};
	if ('logChannelId' in body) {
		const value = body.logChannelId;
		if (value === null || value === '') updates.logChannelId = null;
		else if (isSnowflake(value)) updates.logChannelId = value;
		else return { ok: false, error: 'logChannelId must be a Discord channel id or null.' };
	}

	if ('alertMention' in body) {
		const value = body.alertMention;
		if (value === null || value === '') updates.alertMention = null;
		else if (typeof value === 'string' && value.length <= 128) updates.alertMention = value.trim();
		else return { ok: false, error: 'alertMention must be text up to 128 characters or null.' };
	}

	if ('deleteMessages' in body) {
		if (typeof body.deleteMessages !== 'boolean') return { ok: false, error: 'deleteMessages must be a boolean.' };
		updates.deleteMessages = body.deleteMessages;
	}

	if (Object.keys(updates).length === 0) return { ok: false, error: 'No supported settings were provided.' };
	return { ok: true, value: updates };
}
