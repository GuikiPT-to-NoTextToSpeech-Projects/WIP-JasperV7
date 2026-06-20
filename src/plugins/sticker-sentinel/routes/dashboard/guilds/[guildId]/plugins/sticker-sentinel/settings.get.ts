import { Route } from '@sapphire/plugin-api';
import { authenticateDashboardRequest, requireDashboardPluginAccess } from '../../../../../../../core/lib/dashboardApi';

export class UserRoute extends Route {
	public override async run(request: Route.Request, response: Route.Response) {
		const actor = authenticateDashboardRequest(request, response);
		if (!actor) return;

		const access = await requireDashboardPluginAccess(this.container, actor, request.params.guildId, response, 'sticker-sentinel', 'write');
		if (!access) return;

		const settings = await this.container.services.stickerSentinel!.settings.getOrCreateSettings(request.params.guildId);
		response.json({ settings });
	}
}
