import { Route } from '@sapphire/plugin-api';
import { authenticateDashboardRequest, requireDashboardPluginPermission } from '../../../../../../../core/lib/dashboardApi';
import { serializeDashboardSupportTag } from '../../../../../../lib/dashboardSupportTags';

export class UserRoute extends Route {
	public override async run(request: Route.Request, response: Route.Response) {
		const actor = authenticateDashboardRequest(request, response);
		if (!actor) return;

		const access = await requireDashboardPluginPermission(this.container, actor, request.params.guildId, response, 'support', 'tag-read');
		if (!access) return;

		const tags = await this.container.services.support!.tags.listTags(request.params.guildId);
		response.json({ tags: tags.map(serializeDashboardSupportTag) });
	}
}
