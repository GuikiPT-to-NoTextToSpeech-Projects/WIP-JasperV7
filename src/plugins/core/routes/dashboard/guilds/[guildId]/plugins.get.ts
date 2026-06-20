import { Route } from '@sapphire/plugin-api';
import { authenticateDashboardRequest, requireAnyDashboardGuildAccess, serializeDashboardPlugins } from '../../../../lib/dashboardApi';

export class UserRoute extends Route {
	public override async run(request: Route.Request, response: Route.Response) {
		const actor = authenticateDashboardRequest(request, response);
		if (!actor) return;

		const access = await requireAnyDashboardGuildAccess(this.container, actor, request.params.guildId, response);
		if (!access) return;

		response.json({ plugins: await serializeDashboardPlugins(this.container, request.params.guildId, access) });
	}
}
