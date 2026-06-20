import { Route } from '@sapphire/plugin-api';

export class UserRoute extends Route {
	public override run(_request: Route.Request, response: Route.Response) {
		const client = this.container.client;
		response.json({
			status: client.isReady() ? 'ready' : 'starting',
			environment: process.env.NODE_ENV ?? 'development',
			uptimeSeconds: Math.round(process.uptime()),
			guilds: client.guilds.cache.size,
			commands: this.container.stores.get('commands').size,
			plugins: this.container.services.core?.listPluginStatuses() ?? []
		});
	}
}
