import type { JasperPlugin, JasperPluginContext, JasperPluginManifest } from '../../lib/plugins/types';
import { StickerSentinelSettingsService } from './services/StickerSentinelSettingsService';

export const stickerSentinelPluginManifest: JasperPluginManifest = {
	id: 'sticker-sentinel',
	name: 'Sticker Sentinel',
	version: '0.1.0',
	description: 'Detects forwarded external sticker permission bypasses and removes violating messages.',
	dependencies: ['core', 'guild-config'],
	guildToggleable: true,
	dashboard: {
		configurable: true,
		readPolicy: { allowManageGuild: true },
		writePolicy: { allowManageGuild: true },
		navLabel: 'Sticker Sentinel',
		summary: 'Forwarded sticker bypass detection, message deletion, and moderation logging.'
	}
};

export class StickerSentinelPlugin implements JasperPlugin {
	public readonly manifest = stickerSentinelPluginManifest;

	public constructor(public readonly rootPath: string) {}

	public registerContainer({ container }: JasperPluginContext) {
		container.services.stickerSentinel = {
			settings: new StickerSentinelSettingsService(container.database)
		};
	}
}
