import { Route } from '@sapphire/plugin-api';
import { ensureDatabaseReady } from '../../../lib/database';

export class UserRoute extends Route {
	public override async run(_request: Route.Request, response: Route.Response) {
		let databaseReady = false;
		try {
			await ensureDatabaseReady(this.container.database);
			databaseReady = true;
		} catch {
			databaseReady = false;
		}

		const clientReady = this.container.client.isReady();
		const pluginStatuses = this.container.services.core?.listPluginStatuses() ?? [];
		const pluginsReady = pluginStatuses.every((status) => status.state === 'started');
		const ready = clientReady && databaseReady && pluginsReady;

		response.statusCode = ready ? 200 : 503;
		response.json({ ready, clientReady, databaseReady, pluginsReady, plugins: pluginStatuses });
	}
}
