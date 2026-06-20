import { Route } from '@sapphire/plugin-api';
import {
	authenticateDashboardRequest,
	consumeDashboardRateLimit,
	requireDashboardPluginPermission
} from '../../../../../../../../core/lib/dashboardApi';
import { serializeDashboardSupportTag } from '../../../../../../../lib/dashboardSupportTags';

export class UserRoute extends Route {
	public override async run(request: Route.Request, response: Route.Response) {
		const actor = authenticateDashboardRequest(request, response);
		if (!actor) return;

		const access = await requireDashboardPluginPermission(this.container, actor, request.params.guildId, response, 'support', 'tag-delete');
		if (!access) return;
		if (
			!consumeDashboardRateLimit(this.container, response, {
				bucket: 'dashboard.support_tags.delete',
				key: `guild:${request.params.guildId}:user:${actor.userId}`,
				limit: 12,
				windowMs: 60_000
			})
		)
			return;

		const tag = await this.container.services.support!.tags.deleteTag(request.params.guildId, request.params.tagName);
		if (!tag) {
			response.notFound({ error: 'Support tag was not found.' });
			return;
		}

		void this.container.services.core?.audit.record({
			guildId: request.params.guildId,
			actorId: actor.userId,
			action: 'dashboard.support_tag.delete',
			targetType: 'support_tag',
			targetId: tag.name,
			metadata: { capability: 'support/tag-delete' }
		});

		response.json({ tag: serializeDashboardSupportTag(tag) });
	}
}
