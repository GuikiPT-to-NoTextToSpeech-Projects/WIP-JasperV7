import { Route } from '@sapphire/plugin-api';
import {
	authenticateDashboardRequest,
	consumeDashboardRateLimit,
	requireDashboardPluginPermission
} from '../../../../../../../../core/lib/dashboardApi';
import { serializeDashboardSupportTag, validateDashboardSupportTagUpdate } from '../../../../../../../lib/dashboardSupportTags';
import { SupportTagDuplicateNameError, SupportTagValidationError } from '../../../../../../../services/SupportTagService';

export class UserRoute extends Route {
	public override async run(request: Route.Request, response: Route.Response) {
		const actor = authenticateDashboardRequest(request, response);
		if (!actor) return;

		const access = await requireDashboardPluginPermission(this.container, actor, request.params.guildId, response, 'support', 'tag-write');
		if (!access) return;
		if (
			!consumeDashboardRateLimit(this.container, response, {
				bucket: 'dashboard.support_tags.write',
				key: `guild:${request.params.guildId}:user:${actor.userId}`,
				limit: 30,
				windowMs: 60_000
			})
		)
			return;

		const input = validateDashboardSupportTagUpdate(await request.readBodyJson());
		if (!input.ok) {
			response.badRequest({ error: input.error });
			return;
		}

		try {
			const tag = await this.container.services.support!.tags.updateTag(request.params.guildId, request.params.tagName, {
				...input.value,
				userId: actor.userId
			});
			if (!tag) {
				response.notFound({ error: 'Support tag was not found.' });
				return;
			}

			void this.container.services.core?.audit.record({
				guildId: request.params.guildId,
				actorId: actor.userId,
				action: 'dashboard.support_tag.update',
				targetType: 'support_tag',
				targetId: tag.name,
				metadata: { capability: 'support/tag-write', previousName: request.params.tagName, rich: Boolean(tag.messageData) }
			});

			response.json({ tag: serializeDashboardSupportTag(tag) });
		} catch (error) {
			if (error instanceof SupportTagValidationError || error instanceof SupportTagDuplicateNameError) {
				response.badRequest({ error: error.message });
				return;
			}

			throw error;
		}
	}
}
