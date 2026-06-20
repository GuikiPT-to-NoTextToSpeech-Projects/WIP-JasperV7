import { AllFlowsPrecondition, type Command, type Precondition } from '@sapphire/framework';
import {
	PermissionFlagsBits,
	type APIInteractionGuildMember,
	type ChatInputCommandInteraction,
	type ContextMenuCommandInteraction,
	type GuildMember,
	type Message
} from 'discord.js';
import type { GuildAccessPolicy } from '../../guild-config/services/GuildAccessPolicyService';

interface PluginPermissionPreconditionContext extends Precondition.Context {
	pluginId?: string;
	permission: string;
	fallbackPolicy?: GuildAccessPolicy;
	errorMessage?: string;
}

const defaultErrorMessage = 'You do not have permission to use this feature.';

export class UserPrecondition extends AllFlowsPrecondition {
	public override messageRun(message: Message, command: Command, context: PluginPermissionPreconditionContext) {
		return this.checkAccess(
			{
				guildId: message.guildId,
				userId: message.author.id,
				member: message.member,
				channelId: message.channelId,
				parentChannelId: getParentChannelId(message.channel),
				hasManageGuild: message.member?.permissions.has(PermissionFlagsBits.ManageGuild) ?? false
			},
			command,
			context,
			true
		);
	}

	public override chatInputRun(interaction: ChatInputCommandInteraction, command: Command, context: PluginPermissionPreconditionContext) {
		return this.checkAccess(
			{
				guildId: interaction.guildId,
				userId: interaction.user.id,
				member: interaction.member ?? null,
				channelId: interaction.channelId,
				parentChannelId: getParentChannelId(interaction.channel),
				hasManageGuild: interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) ?? false
			},
			command,
			context,
			false
		);
	}

	public override contextMenuRun(interaction: ContextMenuCommandInteraction, command: Command, context: PluginPermissionPreconditionContext) {
		return this.checkAccess(
			{
				guildId: interaction.guildId,
				userId: interaction.user.id,
				member: interaction.member ?? null,
				channelId: interaction.channelId,
				parentChannelId: getParentChannelId(interaction.channel),
				hasManageGuild: interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) ?? false
			},
			command,
			context,
			false
		);
	}

	private async checkAccess(
		request: {
			guildId: string | null;
			userId: string;
			member: GuildMember | APIInteractionGuildMember | null;
			channelId: string | null;
			parentChannelId: string | null;
			hasManageGuild: boolean;
		},
		command: Command,
		context: PluginPermissionPreconditionContext,
		silent: boolean
	) {
		const errorMessage = context.errorMessage ?? defaultErrorMessage;
		const plugin = this.findPlugin(command, context.pluginId);
		const permission = plugin?.manifest.dashboard?.permissions?.find((entry) => entry.key === context.permission);
		const fallbackPolicy = context.fallbackPolicy ?? permission?.defaultPolicy;

		if (!request.guildId || !plugin || !fallbackPolicy || isEmptyPolicy(fallbackPolicy)) {
			return this.error({ message: errorMessage, context: silent ? { silent: true } : {} });
		}

		const policy = await this.container.services.guildConfig!.pluginPermissions.getEffectivePolicy(
			request.guildId,
			plugin.manifest.id,
			context.permission,
			fallbackPolicy
		);
		const result = await this.container.services.guildConfig!.accessPolicy.canUseFeature({
			guildId: request.guildId,
			userId: request.userId,
			memberRoleIds: request.member ? getMemberRoleIds(request.member) : [],
			channelId: request.channelId,
			parentChannelId: request.parentChannelId,
			hasManageGuild: request.hasManageGuild,
			policy
		});

		return result.allowed ? this.ok() : this.error({ message: errorMessage, context: silent ? { silent: true } : {} });
	}

	private findPlugin(command: Command, pluginId?: string) {
		if (pluginId) return this.container.plugins.get(pluginId);
		return this.container.plugins.listPlugins().find((entry) => command.location.full.startsWith(entry.rootPath)) ?? null;
	}
}

function isEmptyPolicy(policy: GuildAccessPolicy) {
	return (
		!policy.allowManageGuild &&
		!policy.channelBuckets?.length &&
		!policy.channelIds?.length &&
		!policy.roleBuckets?.length &&
		!policy.roleIds?.length &&
		!policy.userBuckets?.length &&
		!policy.userIds?.length
	);
}

function getMemberRoleIds(member: GuildMember | APIInteractionGuildMember) {
	if ('roles' in member && Array.isArray(member.roles)) return member.roles;
	return [...(member as GuildMember).roles.cache.keys()];
}

function getParentChannelId(channel: unknown) {
	if (typeof channel !== 'object' || channel === null || !('parentId' in channel)) return null;
	const parentId = (channel as { parentId?: unknown }).parentId;
	return typeof parentId === 'string' ? parentId : null;
}

declare module '@sapphire/framework' {
	interface Preconditions {
		PluginPermission: PluginPermissionPreconditionContext;
	}
}
