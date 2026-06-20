import type { JasperPluginPermissionManifest } from '../../lib/plugins/types';
import type { GuildAccessPolicy } from '../guild-config/services/GuildAccessPolicyService';

export const moderationPermissionPolicies = {
	snipe: { allowManageGuild: true } satisfies GuildAccessPolicy,
	automodCheck: { allowManageGuild: true } satisfies GuildAccessPolicy,
	topics: { allowManageGuild: true } satisfies GuildAccessPolicy,
	virusTotal: { allowManageGuild: true } satisfies GuildAccessPolicy,
	legacyBotCleanup: { allowManageGuild: true } satisfies GuildAccessPolicy
};

export const moderationPluginPermissions = [
	{
		key: 'snipe',
		label: 'Snipe',
		description: 'Read recently deleted messages in configured channels.',
		commandNames: ['/snipe'],
		defaultPolicy: moderationPermissionPolicies.snipe
	},
	{
		key: 'automod-check',
		label: 'Automod check',
		description: 'Run manual content checks against loaded automod rules.',
		commandNames: ['/automod-check'],
		defaultPolicy: moderationPermissionPolicies.automodCheck
	},
	{
		key: 'topics',
		label: 'Topics',
		description: 'Send configured discussion topics and AI topic prompts.',
		commandNames: ['/topic', '/topic-ai'],
		defaultPolicy: moderationPermissionPolicies.topics
	},
	{
		key: 'virustotal',
		label: 'VirusTotal',
		description: 'Analyze files, URLs, domains, and IP addresses.',
		commandNames: ['/virustotal'],
		defaultPolicy: moderationPermissionPolicies.virusTotal
	},
	{
		key: 'legacy-bot-cleanup',
		label: 'Bot cleanup',
		description: 'Keep command helper messages visible only for permitted staff-triggered commands.',
		defaultPolicy: moderationPermissionPolicies.legacyBotCleanup
	}
] as const satisfies readonly JasperPluginPermissionManifest[];
