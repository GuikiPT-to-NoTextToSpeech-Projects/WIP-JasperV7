import type { JasperPlugin, JasperPluginContext, JasperPluginManifest } from '../../lib/plugins/types';
import { AuditLogService } from './services/AuditLogService';
import { CommandBlacklistService } from './services/CommandBlacklistService';
import { RateLimitService } from './services/RateLimitService';

export const corePluginManifest = {
	id: 'core',
	name: 'Core',
	description: 'Shared runtime, diagnostics, and base bot commands.',
	version: '0.1.0',
	guildToggleable: false,
	dashboard: {
		configurable: false,
		navLabel: 'Core',
		summary: 'Runtime health, audit logs, command blacklists, and shared bot services.'
	},
	dependencies: []
} satisfies JasperPluginManifest;

export class CorePlugin implements JasperPlugin {
	public readonly manifest = corePluginManifest;

	public constructor(public readonly rootPath: string) {}

	public registerContainer({ container, manager }: JasperPluginContext) {
		container.services.core = {
			audit: new AuditLogService(container.database),
			commandBlacklist: new CommandBlacklistService(container.database),
			rateLimits: new RateLimitService(),
			listPlugins: () => manager.listManifests(),
			listPluginStatuses: () => manager.listStatuses()
		};
	}
}
