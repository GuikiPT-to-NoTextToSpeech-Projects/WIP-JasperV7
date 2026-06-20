import { AllFlowsPrecondition, type Command, type Precondition } from '@sapphire/framework';
import { PermissionFlagsBits, type ChatInputCommandInteraction, type ContextMenuCommandInteraction, type Message } from 'discord.js';
import { userBucketKeys, type UserBucketKey } from '../../guild-config/services/GuildUserSettingsService';

type AllowedGuildUserBucketsContext = Precondition.Context & {
	buckets?: readonly UserBucketKey[];
	allowManageGuild?: boolean;
	errorMessage?: string;
};

const defaultErrorMessage = 'This command may only be used by configured users.';

export class UserPrecondition extends AllFlowsPrecondition {
	public override messageRun(message: Message, _command: Command, context: AllowedGuildUserBucketsContext) {
		return this.checkUserAccess(
			message.guildId,
			message.author.id,
			message.member?.permissions.has(PermissionFlagsBits.ManageGuild) ?? false,
			context,
			true
		);
	}

	public override chatInputRun(interaction: ChatInputCommandInteraction, _command: Command, context: AllowedGuildUserBucketsContext) {
		return this.checkUserAccess(
			interaction.guildId,
			interaction.user.id,
			interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) ?? false,
			context,
			false
		);
	}

	public override contextMenuRun(interaction: ContextMenuCommandInteraction, _command: Command, context: AllowedGuildUserBucketsContext) {
		return this.checkUserAccess(
			interaction.guildId,
			interaction.user.id,
			interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) ?? false,
			context,
			false
		);
	}

	private async checkUserAccess(
		guildId: string | null,
		userId: string,
		hasManageGuild: boolean,
		context: AllowedGuildUserBucketsContext,
		silent: boolean
	) {
		const buckets: UserBucketKey[] = Array.isArray(context.buckets) ? context.buckets.filter(isUserBucketKey) : [];
		const errorMessage = context.errorMessage ?? defaultErrorMessage;

		if (!guildId) return this.error({ message: errorMessage, context: silent ? { silent: true } : {} });
		if (buckets.length === 0) return this.error({ message: errorMessage, context: silent ? { silent: true } : {} });

		const result = await this.container.services.guildConfig?.accessPolicy.canUseFeature({
			guildId,
			userId,
			hasManageGuild,
			policy: {
				userBuckets: buckets,
				allowManageGuild: context.allowManageGuild ?? false
			}
		});

		return result?.allowed ? this.ok() : this.error({ message: errorMessage, context: silent ? { silent: true } : {} });
	}
}

function isUserBucketKey(value: unknown): value is UserBucketKey {
	return typeof value === 'string' && userBucketKeys.includes(value as UserBucketKey);
}

declare module '@sapphire/framework' {
	interface Preconditions {
		AllowedGuildUserBuckets: AllowedGuildUserBucketsContext;
	}
}
