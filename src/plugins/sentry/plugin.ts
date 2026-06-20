import type { JasperPlugin, JasperPluginContext, JasperPluginManifest } from '../../lib/plugins/types';
import { flushSentry, initializeSentry } from './lib';

export const sentryPluginManifest = {
	id: 'sentry',
	name: 'Sentry',
	description: 'Error reporting listeners backed by the Sentry integration.',
	version: '0.1.0',
	guildToggleable: false,
	dashboard: {
		configurable: false,
		navLabel: 'Sentry',
		summary: 'Error reporting is controlled by environment configuration.'
	},
	dependencies: []
} satisfies JasperPluginManifest;

export class SentryPlugin implements JasperPlugin {
	public readonly manifest = sentryPluginManifest;

	public constructor(public readonly rootPath: string) {}

	public initialize({ client }: JasperPluginContext) {
		if (!initializeSentry()) client.logger.debug('Sentry disabled. Set SENTRY_DSN to enable error reporting.');
	}

	public async stop() {
		await flushSentry();
	}
}
