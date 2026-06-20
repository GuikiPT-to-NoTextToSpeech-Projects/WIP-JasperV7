import { AllFlowsPrecondition, type Command, type Precondition } from '@sapphire/framework';
import { type ChatInputCommandInteraction, type ContextMenuCommandInteraction, type Message } from 'discord.js';
import { channelBucketKeys, type ChannelBucketKey } from '../../guild-config/services/GuildChannelSettingsService';

type AllowedGuildChannelBucketsContext = Precondition.Context & {
	buckets?: readonly ChannelBucketKey[];
	allowUnconfigured?: boolean;
	errorMessage?: string;
};

const defaultErrorMessage = 'This command may only be used in configured channels.';

export class UserPrecondition extends AllFlowsPrecondition {
	public override messageRun(message: Message, _command: Command, context: AllowedGuildChannelBucketsContext) {
		return this.checkChannelAccess(message.guildId, message.channelId, getParentChannelId(message.channel), context, true);
	}

	public override chatInputRun(interaction: ChatInputCommandInteraction, _command: Command, context: AllowedGuildChannelBucketsContext) {
		return this.checkChannelAccess(interaction.guildId, interaction.channelId, getParentChannelId(interaction.channel), context, false);
	}

	public override contextMenuRun(interaction: ContextMenuCommandInteraction, _command: Command, context: AllowedGuildChannelBucketsContext) {
		return this.checkChannelAccess(interaction.guildId, interaction.channelId, getParentChannelId(interaction.channel), context, false);
	}

	private async checkChannelAccess(
		guildId: string | null,
		channelId: string | null,
		parentChannelId: string | null,
		context: AllowedGuildChannelBucketsContext,
		silent: boolean
	) {
		const buckets: ChannelBucketKey[] = Array.isArray(context.buckets) ? context.buckets.filter(isChannelBucketKey) : [];
		const errorMessage = context.errorMessage ?? defaultErrorMessage;

		if (!guildId || !channelId) return this.error({ message: errorMessage, context: silent ? { silent: true } : {} });
		if (buckets.length === 0) return this.error({ message: errorMessage, context: silent ? { silent: true } : {} });

		const result = await this.container.services.guildConfig?.accessPolicy.canUseFeature({
			guildId,
			channelId,
			parentChannelId,
			policy: {
				channelBuckets: buckets,
				allowUnconfiguredChannels: context.allowUnconfigured ?? false
			}
		});

		return result?.allowed ? this.ok() : this.error({ message: errorMessage, context: silent ? { silent: true } : {} });
	}
}

function getParentChannelId(channel: unknown) {
	if (typeof channel !== 'object' || channel === null || !('parentId' in channel)) return null;
	const parentId = (channel as { parentId?: unknown }).parentId;
	return typeof parentId === 'string' ? parentId : null;
}

function isChannelBucketKey(value: unknown): value is ChannelBucketKey {
	return typeof value === 'string' && channelBucketKeys.includes(value as ChannelBucketKey);
}

declare module '@sapphire/framework' {
	interface Preconditions {
		AllowedGuildChannelBuckets: AllowedGuildChannelBucketsContext;
	}
}
