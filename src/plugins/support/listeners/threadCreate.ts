import { ApplyOptions } from '@sapphire/decorators';
import { Events, Listener } from '@sapphire/framework';
import { ChannelType, MessageType, type ThreadChannel } from 'discord.js';

@ApplyOptions<Listener.Options>({ event: Events.ThreadCreate })
export class SupportThreadCreateListener extends Listener<typeof Events.ThreadCreate> {
	public override async run(thread: ThreadChannel, newlyCreated: boolean) {
		if (!newlyCreated || !thread.guildId || thread.parent?.type !== ChannelType.GuildForum) return;

		const settings = await this.container.services.support?.settings.getSettings(thread.guildId);
		if (!settings?.supportForumChannelId || settings.supportForumChannelId !== thread.parentId) return;

		const ownerId =
			thread.ownerId ??
			(await thread
				.fetchOwner()
				.then((owner) => owner?.id)
				.catch(() => null));
		if (!ownerId) return;

		const starter = await thread.fetchStarterMessage().catch(() => null);
		if (starter?.author.id === ownerId) {
			await starter.pin('Automatic pin of first support message.').catch(() => undefined);
			await this.container.services.support?.threads.recordAuthorActivity({
				threadId: thread.id,
				guildId: thread.guildId,
				authorId: ownerId,
				timestamp: starter.createdAt,
				messageId: starter.id
			});
		}

		setTimeout(() => {
			void thread.messages
				.fetch({ limit: 5 })
				.then((messages) =>
					messages
						.find((message) => message.type === MessageType.ChannelPinnedMessage)
						?.delete()
						.catch(() => undefined)
				)
				.catch(() => undefined);
		}, 1000);
	}
}
