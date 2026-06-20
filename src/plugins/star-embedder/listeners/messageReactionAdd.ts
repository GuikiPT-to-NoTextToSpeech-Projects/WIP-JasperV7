import { ApplyOptions } from '@sapphire/decorators';
import { Events, Listener } from '@sapphire/framework';
import type { MessageReaction, PartialMessageReaction, PartialUser, User } from 'discord.js';

@ApplyOptions<Listener.Options>({ event: Events.MessageReactionAdd })
export class StarEmbedderMessageReactionAddListener extends Listener<typeof Events.MessageReactionAdd> {
	private readonly processing = new Set<string>();

	public override async run(reaction: MessageReaction | PartialMessageReaction, user: User | PartialUser) {
		if (user.bot) return;

		if (reaction.partial) {
			reaction = await reaction.fetch().catch((error) => {
				this.container.logger.warn('StarEmbedder could not fetch partial reaction:', error);
				return reaction;
			});
		}

		const guildId = reaction.message.guildId;
		if (!guildId) return;

		const enabled = await this.container.services.guildConfig?.config.isPluginEnabled(guildId, 'star-embedder');
		if (!enabled) return;

		const skullboard = this.container.services.starEmbedder!.skullboard;
		const settings = await skullboard.getSettings(guildId);
		if (!settings?.skullboardChannelId) return;
		if (reaction.message.channelId === settings.skullboardChannelId) return;
		if (reaction.emoji.name !== settings.skullEmoji) return;
		if ((reaction.count ?? 0) < settings.skullThreshold) return;

		const existing = await skullboard.findPostedMessage(guildId, reaction.message.id);
		if (existing) return;

		const lockKey = `${guildId}:${reaction.message.id}`;
		if (this.processing.has(lockKey)) return;
		this.processing.add(lockKey);

		try {
			const message = await reaction.message.fetch(true);
			if (await skullboard.isMessageBlacklisted(message)) return;
			if (!message.guild) return;

			await skullboard.executeSkullboardPost({
				message,
				guild: message.guild,
				settings,
				reactionCount: reaction.count ?? settings.skullThreshold
			});
		} catch (error) {
			this.container.logger.error('StarEmbedder skullboard pipeline failed:', error);
		} finally {
			this.processing.delete(lockKey);
		}
	}
}
