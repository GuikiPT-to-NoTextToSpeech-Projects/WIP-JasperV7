import { Route } from '@sapphire/plugin-api';
import { authenticateDashboardRequest, isRecord, isSnowflake, requireDashboardPluginAccess } from '../../../../../../../core/lib/dashboardApi';
import type { GuildSupportSettings } from '../../../../../../database/schema';
import type { SupportSettingKey } from '../../../../../../services/GuildSupportSettingsService';

const textKeys = ['supportForumChannelId', 'resolvedTagId', 'waitingForUpdateTagId'] satisfies SupportSettingKey[];
const numberKeys = ['inactivityReminderMinutes', 'autoCloseMinutes'] satisfies SupportSettingKey[];

export class UserRoute extends Route {
	public override async run(request: Route.Request, response: Route.Response) {
		const actor = authenticateDashboardRequest(request, response);
		if (!actor) return;

		const access = await requireDashboardPluginAccess(this.container, actor, request.params.guildId, response, 'support', 'write');
		if (!access) return;

		const updates = validateSupportSettingsUpdate(await request.readBodyJson());
		if (!updates.ok) {
			response.badRequest({ error: updates.error });
			return;
		}

		const settings = await this.container.services.support!.settings.updateSettings(request.params.guildId, updates.value);
		void this.container.services.core?.audit.record({
			guildId: request.params.guildId,
			actorId: actor.userId,
			action: 'dashboard.support.settings.update',
			targetType: 'plugin',
			targetId: 'support',
			metadata: { keys: Object.keys(updates.value) }
		});

		response.json({ settings });
	}
}

function validateSupportSettingsUpdate(
	body: unknown
): { ok: true; value: Partial<Pick<GuildSupportSettings, SupportSettingKey>> } | { ok: false; error: string } {
	if (!isRecord(body)) return { ok: false, error: 'Expected a JSON object.' };

	const updates: Partial<Pick<GuildSupportSettings, SupportSettingKey>> = {};
	for (const key of textKeys) {
		if (!(key in body)) continue;
		const value = body[key];
		if (value === null || value === '') {
			updates[key] = null;
			continue;
		}

		if (!isSnowflake(value)) return { ok: false, error: `${key} must be a Discord id or null.` };
		updates[key] = value;
	}

	for (const key of numberKeys) {
		if (!(key in body)) continue;
		const value = body[key];
		if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 43_200) {
			return { ok: false, error: `${key} must be an integer between 1 and 43200 minutes.` };
		}

		updates[key] = value;
	}

	if (Object.keys(updates).length === 0) return { ok: false, error: 'No supported settings were provided.' };
	return { ok: true, value: updates };
}
