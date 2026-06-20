import { Route } from '@sapphire/plugin-api';
import { authenticateDashboardRequest, requireDashboardPluginAccess } from '../../../../../../../core/lib/dashboardApi';

export class UserRoute extends Route {
	public override async run(request: Route.Request, response: Route.Response) {
		const actor = authenticateDashboardRequest(request, response);
		if (!actor) return;

		const access = await requireDashboardPluginAccess(this.container, actor, request.params.guildId, response, 'star-embedder', 'write');
		if (!access) return;

		const skullboard = this.container.services.starEmbedder!.skullboard;
		const settings = await skullboard.getOrCreateSettings(request.params.guildId);
		const blacklist = await skullboard.listBlacklist(request.params.guildId);
		response.json({ settings, blacklist });
	}
}
