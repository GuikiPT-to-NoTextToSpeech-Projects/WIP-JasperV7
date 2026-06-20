import type { JasperPluginPermissionManifest } from '../../lib/plugins/types';
import type { GuildAccessPolicy } from '../guild-config/services/GuildAccessPolicyService';

const pluginAdminPolicy = { allowManageGuild: true } satisfies GuildAccessPolicy;

export const starEmbedderPermissionPolicies = {
	manage: pluginAdminPolicy,
	forcePost: pluginAdminPolicy
};

export const starEmbedderPluginPermissions = [
	{
		key: 'manage',
		label: 'Skullboard management',
		description: 'Configure the skullboard, reaction threshold, emoji, and blacklist.',
		commandNames: ['/skullboard config-view', '/skullboard config-edit', '/skullboard blacklist-add', '/skullboard blacklist-remove'],
		defaultPolicy: starEmbedderPermissionPolicies.manage
	},
	{
		key: 'force-post',
		label: 'Manual posting',
		description: 'Force-post and update rendered skullboard entries.',
		commandNames: ['/skullboard force-post', '/skullboard update'],
		defaultPolicy: starEmbedderPermissionPolicies.forcePost
	}
] as const satisfies readonly JasperPluginPermissionManifest[];
