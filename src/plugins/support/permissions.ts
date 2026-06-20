import type { JasperPluginPermissionManifest } from '../../lib/plugins/types';
import type { GuildAccessPolicy } from '../guild-config/services/GuildAccessPolicyService';

const pluginAdminPolicy = { allowManageGuild: true } satisfies GuildAccessPolicy;

export const supportPermissionPolicies = {
	threadActions: pluginAdminPolicy,
	tagRead: pluginAdminPolicy,
	tagWrite: pluginAdminPolicy,
	tagDelete: pluginAdminPolicy,
	tagUse: pluginAdminPolicy,
	maintenance: pluginAdminPolicy
};

export const supportPluginPermissions = [
	{
		key: 'thread-actions',
		label: 'Thread actions',
		description: 'Resolve, mark done, mark no response, and dismiss support reminders.',
		commandNames: ['/resolve', '/is_done', '/no_response'],
		defaultPolicy: supportPermissionPolicies.threadActions
	},
	{
		key: 'tag-read',
		label: 'Tag library access',
		description: 'View, inspect, and export support tags from the dashboard and commands.',
		commandNames: ['/tag raw', '/tag info', '/tag export'],
		defaultPolicy: supportPermissionPolicies.tagRead,
		dashboardAccess: true
	},
	{
		key: 'tag-write',
		label: 'Tag editing',
		description: 'Create, edit, and import support tags.',
		commandNames: ['/tag create', '/tag edit', '/tag import'],
		defaultPolicy: supportPermissionPolicies.tagWrite,
		dashboardAccess: true
	},
	{
		key: 'tag-delete',
		label: 'Tag deletion',
		description: 'Delete support tags.',
		commandNames: ['/tag delete'],
		defaultPolicy: supportPermissionPolicies.tagDelete,
		dashboardAccess: true
	},
	{
		key: 'tag-use',
		label: 'Tag usage channels',
		description: 'Channels where tag lookup and sending commands are allowed.',
		commandNames: ['/tag use', '/tag show', '/tag list'],
		defaultPolicy: supportPermissionPolicies.tagUse
	},
	{
		key: 'maintenance',
		label: 'Maintenance',
		description: 'Support maintenance commands and cleanup operations.',
		commandNames: ['/support clean-inactive-threads-db'],
		defaultPolicy: supportPermissionPolicies.maintenance
	}
] as const satisfies readonly JasperPluginPermissionManifest[];
