import { Route } from '@sapphire/plugin-api';
import { authenticateDashboardRequest, listDashboardGuilds } from '../../lib/dashboardApi';

export class UserRoute extends Route {
	public override async run(request: Route.Request, response: Route.Response) {
		const actor = authenticateDashboardRequest(request, response);
		if (!actor) return;

		response.json({ guilds: await listDashboardGuilds(this.container, actor) });
	}
}
