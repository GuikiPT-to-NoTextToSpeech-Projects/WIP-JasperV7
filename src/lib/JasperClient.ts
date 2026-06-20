import { container, SapphireClient } from '@sapphire/framework';
import { envParseString } from '@skyra/env-utilities';
import type { ClientOptions } from 'discord.js';
import { jasperPlugins } from '../plugins';
import { createDatabaseClient } from './database';
import { PluginManager } from './plugins/PluginManager';
import './plugins/container';

export class JasperClient extends SapphireClient {
	public readonly pluginManager: PluginManager;

	public constructor(options: ClientOptions) {
		super(options);

		const { database, pool } = createDatabaseClient(envParseString('DATABASE_URL'));
		container.database = database;
		container.databasePool = pool;
		container.services = container.services ?? {};
		this.pluginManager = new PluginManager(this, jasperPlugins);
		container.plugins = this.pluginManager;
		this.pluginManager.registerStorePaths();
	}

	public async initializePlugins() {
		await this.pluginManager.initializeAll();
	}

	public async startPlugins() {
		await this.pluginManager.startAll();
	}

	public async stopPlugins() {
		await this.pluginManager.stopAll();
	}

	public override async destroy() {
		await container.databasePool.end();
		return super.destroy();
	}
}
