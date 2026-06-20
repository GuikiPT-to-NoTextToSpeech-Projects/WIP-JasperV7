import { AllFlowsPrecondition, type Command, type Precondition } from '@sapphire/framework';
import {
	PermissionFlagsBits,
	type APIInteractionGuildMember,
	type ChatInputCommandInteraction,
	type ContextMenuCommandInteraction,
	type GuildMember,
	type Message
} from 'discord.js';
import { roleBucketKeys, type RoleBucketKey } from '../../guild-config/services/GuildRoleSettingsService';

type AllowedGuildRoleBucketsContext = Precondition.Context & {
	buckets?: readonly RoleBucketKey[];
	allowManageGuild?: boolean;
	errorMessage?: string;
};

const defaultErrorMessage = 'This command may only be used by users with configured roles.';

export class UserPrecondition extends AllFlowsPrecondition {
	public override messageRun(message: Message, _command: Command, context: AllowedGuildRoleBucketsContext) {
		return this.checkMemberAccess(
			message.guildId,
			message.author.id,
			message.member,
			message.member?.permissions.has(PermissionFlagsBits.ManageGuild) ?? false,
			context,
			true
		);
	}

	public override chatInputRun(interaction: ChatInputCommandInteraction, _command: Command, context: AllowedGuildRoleBucketsContext) {
		return this.checkMemberAccess(
			interaction.guildId,
			interaction.user.id,
			interaction.member ?? null,
			interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) ?? false,
			context,
			false
		);
	}

	public override contextMenuRun(interaction: ContextMenuCommandInteraction, _command: Command, context: AllowedGuildRoleBucketsContext) {
		return this.checkMemberAccess(
			interaction.guildId,
			interaction.user.id,
			interaction.member ?? null,
			interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) ?? false,
			context,
			false
		);
	}

	private async checkMemberAccess(
		guildId: string | null,
		userId: string,
		member: GuildMember | APIInteractionGuildMember | null,
		hasManageGuild: boolean,
		context: AllowedGuildRoleBucketsContext,
		silent: boolean
	) {
		const buckets: RoleBucketKey[] = Array.isArray(context.buckets) ? context.buckets.filter(isRoleBucketKey) : [];
		const errorMessage = context.errorMessage ?? defaultErrorMessage;

		if (!guildId || !member || buckets.length === 0) return this.error({ message: errorMessage, context: silent ? { silent: true } : {} });

		const result = await this.container.services.guildConfig?.accessPolicy.canUseFeature({
			guildId,
			userId,
			memberRoleIds: getMemberRoleIds(member),
			hasManageGuild,
			policy: {
				roleBuckets: buckets,
				allowManageGuild: context.allowManageGuild ?? false
			}
		});

		return result?.allowed ? this.ok() : this.error({ message: errorMessage, context: silent ? { silent: true } : {} });
	}
}

function getMemberRoleIds(member: GuildMember | APIInteractionGuildMember) {
	if ('roles' in member && Array.isArray(member.roles)) return member.roles;
	return [...(member as GuildMember).roles.cache.keys()];
}

function isRoleBucketKey(value: unknown): value is RoleBucketKey {
	return typeof value === 'string' && roleBucketKeys.includes(value as RoleBucketKey);
}

declare module '@sapphire/framework' {
	interface Preconditions {
		AllowedGuildRoleBuckets: AllowedGuildRoleBucketsContext;
	}
}
