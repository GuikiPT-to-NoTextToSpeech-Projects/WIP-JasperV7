import { AllFlowsPrecondition, type Command, type Precondition } from '@sapphire/framework';
import {
	PermissionFlagsBits,
	type APIInteractionGuildMember,
	type ChatInputCommandInteraction,
	type ContextMenuCommandInteraction,
	type GuildMember,
	type Message
} from 'discord.js';
import { channelBucketKeys } from '../../guild-config/services/GuildChannelSettingsService';
import { type GuildAccessPolicy } from '../../guild-config/services/GuildAccessPolicyService';
import { roleBucketKeys } from '../../guild-config/services/GuildRoleSettingsService';
import { userBucketKeys } from '../../guild-config/services/GuildUserSettingsService';

type GuildAccessPolicyPreconditionContext = Precondition.Context &
	GuildAccessPolicy & {
		policy?: GuildAccessPolicy;
		errorMessage?: string;
	};

const defaultErrorMessage = 'This command is not allowed here.';

export class UserPrecondition extends AllFlowsPrecondition {
	public override messageRun(message: Message, _command: Command, context: GuildAccessPolicyPreconditionContext) {
		return this.checkAccess(
			{
				guildId: message.guildId,
				userId: message.author.id,
				member: message.member,
				channelId: message.channelId,
				parentChannelId: getParentChannelId(message.channel),
				hasManageGuild: message.member?.permissions.has(PermissionFlagsBits.ManageGuild) ?? false
			},
			context,
			true
		);
	}

	public override chatInputRun(interaction: ChatInputCommandInteraction, _command: Command, context: GuildAccessPolicyPreconditionContext) {
		return this.checkAccess(
			{
				guildId: interaction.guildId,
				userId: interaction.user.id,
				member: interaction.member ?? null,
				channelId: interaction.channelId,
				parentChannelId: getParentChannelId(interaction.channel),
				hasManageGuild: interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) ?? false
			},
			context,
			false
		);
	}

	public override contextMenuRun(interaction: ContextMenuCommandInteraction, _command: Command, context: GuildAccessPolicyPreconditionContext) {
		return this.checkAccess(
			{
				guildId: interaction.guildId,
				userId: interaction.user.id,
				member: interaction.member ?? null,
				channelId: interaction.channelId,
				parentChannelId: getParentChannelId(interaction.channel),
				hasManageGuild: interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) ?? false
			},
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
		context: GuildAccessPolicyPreconditionContext,
		silent: boolean
	) {
		const policy = normalizePolicy(context);
		const errorMessage = context.errorMessage ?? defaultErrorMessage;

		if (!request.guildId || isEmptyPolicy(policy)) return this.error({ message: errorMessage, context: silent ? { silent: true } : {} });

		const result = await this.container.services.guildConfig?.accessPolicy.canUseFeature({
			guildId: request.guildId,
			userId: request.userId,
			memberRoleIds: request.member ? getMemberRoleIds(request.member) : [],
			channelId: request.channelId,
			parentChannelId: request.parentChannelId,
			hasManageGuild: request.hasManageGuild,
			policy
		});

		return result?.allowed ? this.ok() : this.error({ message: errorMessage, context: silent ? { silent: true } : {} });
	}
}

function normalizePolicy(context: GuildAccessPolicyPreconditionContext): GuildAccessPolicy {
	const policy = context.policy ?? context;

	return {
		channelBuckets: filterBuckets(policy.channelBuckets, channelBucketKeys),
		channelIds: filterIds(policy.channelIds),
		roleBuckets: filterBuckets(policy.roleBuckets, roleBucketKeys),
		roleIds: filterIds(policy.roleIds),
		userBuckets: filterBuckets(policy.userBuckets, userBucketKeys),
		userIds: filterIds(policy.userIds),
		allowManageGuild: policy.allowManageGuild ?? false,
		allowUnconfiguredChannels: policy.allowUnconfiguredChannels ?? false
	};
}

function isEmptyPolicy(policy: GuildAccessPolicy) {
	return (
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

function filterBuckets<const Bucket extends string>(values: readonly Bucket[] | undefined, allowed: readonly Bucket[]) {
	return Array.isArray(values) ? values.filter((value) => allowed.includes(value)) : [];
}

function filterIds(values: readonly string[] | undefined) {
	return Array.isArray(values) ? [...new Set(values.filter((value) => /^\d{1,20}$/.test(value)))] : [];
}

declare module '@sapphire/framework' {
	interface Preconditions {
		GuildAccessPolicy: GuildAccessPolicyPreconditionContext;
	}
}
