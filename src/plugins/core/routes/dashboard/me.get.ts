import { Route } from '@sapphire/plugin-api';
import { authenticateDashboardRequest } from '../../lib/dashboardApi';

export class UserRoute extends Route {
	public override run(request: Route.Request, response: Route.Response) {
		const actor = authenticateDashboardRequest(request, response);
		if (!actor) return;

		response.json({
			userId: actor.userId,
			bot: this.container.client.user
				? {
						id: this.container.client.user.id,
						name: this.container.client.user.username,
						avatarUrl: this.container.client.user.displayAvatarURL({ size: 128 })
					}
				: null,
			guildCount: this.container.client.guilds.cache.size
		});
	}
}
