import './lib/setup';

import { container, LogLevel } from '@sapphire/framework';
import { envParseInteger } from '@skyra/env-utilities';
import { GatewayIntentBits, Partials } from 'discord.js';
import { JasperClient } from './lib/JasperClient';
import { DefaultPrefix } from './lib/constants';
import { createDailyFileLogger } from './lib/logging';
import { runStartupPreflight } from './lib/preflight';
import { captureSentryException } from './plugins/sentry/lib';
import { flushSentry } from './plugins/sentry/lib';

const fileLogger = createDailyFileLogger();

const client = new JasperClient({
	api: {
		origin: '*',
		listenOptions: {
			port: envParseInteger('API_PORT', 4000)
		}
	},
	defaultPrefix: DefaultPrefix,
	fetchPrefix: async (message) => {
		if (!message.guildId) return DefaultPrefix;

		try {
			const prefix = await container.services.guildConfig?.config.getPrefix(message.guildId);
			return prefix ?? DefaultPrefix;
		} catch (error) {
			captureSentryException(error, { level: 'error', tags: { event: 'fetchPrefix' }, extra: { guildId: message.guildId } });
			message.client.logger.error('Failed to fetch guild prefix', error);
			return DefaultPrefix;
		}
	},
	regexPrefix: /^(hey +)?bot[,! ]/i,
	caseInsensitiveCommands: true,
	logger: {
		level: LogLevel.Debug,
		stdout: fileLogger.stdout,
		stderr: fileLogger.stderr,
		depth: 1
	},
	shards: 'auto',
	intents: [
		GatewayIntentBits.DirectMessageReactions,
		GatewayIntentBits.DirectMessages,
		GatewayIntentBits.GuildModeration,
		GatewayIntentBits.GuildExpressions,
		GatewayIntentBits.GuildMembers,
		GatewayIntentBits.GuildMessageReactions,
		GatewayIntentBits.GuildMessages,
		GatewayIntentBits.Guilds,
		GatewayIntentBits.GuildVoiceStates,
		GatewayIntentBits.MessageContent
	],
	partials: [Partials.Channel],
	loadMessageCommandListeners: true
});

const main = async () => {
	try {
		await runStartupPreflight(client);
		client.logger.info('Initializing plugins');
		await client.initializePlugins();
		client.logger.info('Logging in');
		await client.login();
		await client.startPlugins();
		client.logger.info('logged in');
	} catch (error) {
		captureSentryException(error, { level: 'fatal', tags: { event: 'startup' } });
		client.logger.fatal(error);

		try {
			await client.stopPlugins();
			await client.destroy();
		} finally {
			await fileLogger.close();
		}

		process.exit(1);
	}
};

let shuttingDown = false;

async function shutdown(reason: string, exitCode: number) {
	if (shuttingDown) return;
	shuttingDown = true;

	client.logger.info(`Shutting down: ${reason}`);
	try {
		await client.stopPlugins();
		await client.destroy();
		await flushSentry(2_000);
	} catch (error) {
		captureSentryException(error, { level: 'fatal', tags: { event: 'shutdown' }, extra: { reason } });
		client.logger.fatal(error);
		exitCode = 1;
	} finally {
		await fileLogger.close();
		process.exit(exitCode);
	}
}

process.once('SIGINT', () => void shutdown('SIGINT', 0));
process.once('SIGTERM', () => void shutdown('SIGTERM', 0));

process.on('uncaughtException', (error) => {
	captureSentryException(error, { level: 'fatal', tags: { event: 'uncaughtException' } });
	void shutdown('uncaughtException', 1);
});

process.on('unhandledRejection', (reason) => {
	captureSentryException(reason, { level: 'fatal', tags: { event: 'unhandledRejection' } });
	void shutdown('unhandledRejection', 1);
});

void main();
