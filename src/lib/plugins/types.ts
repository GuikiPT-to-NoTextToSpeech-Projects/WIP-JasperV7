import type { Container, SapphireClient } from '@sapphire/framework';
import type { Awaitable } from '@sapphire/utilities';
import type { GuildAccessPolicy } from '../../plugins/guild-config/services/GuildAccessPolicyService';
import type { PluginManager } from './PluginManager';

export interface JasperPluginDashboardManifest {
	readonly configurable: boolean;
	readonly readPolicy?: GuildAccessPolicy;
	readonly writePolicy?: GuildAccessPolicy;
	readonly permissions?: readonly JasperPluginPermissionManifest[];
	readonly navLabel?: string;
	readonly summary?: string;
}

export interface JasperPluginPermissionManifest {
	readonly key: string;
	readonly label: string;
	readonly description?: string;
	readonly commandNames?: readonly string[];
	readonly defaultPolicy: GuildAccessPolicy;
	readonly dashboardAccess?: boolean;
}

export interface JasperPluginManifest {
	readonly id: string;
	readonly name: string;
	readonly description: string;
	readonly version: string;
	readonly guildToggleable: boolean;
	readonly dashboard?: JasperPluginDashboardManifest;
	readonly dependencies?: readonly string[];
}

export interface JasperPluginContext {
	readonly client: SapphireClient;
	readonly container: Container;
	readonly manager: PluginManager;
}

export interface JasperPlugin {
	readonly manifest: JasperPluginManifest;
	readonly rootPath: string;

	registerContainer?(context: JasperPluginContext): Awaitable<void>;
	initialize?(context: JasperPluginContext): Awaitable<void>;
	start?(context: JasperPluginContext): Awaitable<void>;
	stop?(context: JasperPluginContext): Awaitable<void>;
}
