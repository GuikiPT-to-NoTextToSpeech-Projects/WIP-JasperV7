import type { SapphireClient } from '@sapphire/framework';
import {
	ActionRowBuilder,
	ButtonBuilder,
	ButtonStyle,
	ChannelType,
	type APIMessageTopLevelComponent,
	type Message,
	type ThreadChannel
} from 'discord.js';
import { componentsV2Send } from '../../core/utils/componentsV2';
import { supportReminderButtonCustomId } from '../interaction-handlers/supportThreadReminderButton';
import type { GuildSupportSettingsService } from './GuildSupportSettingsService';
import type { SupportThreadService } from './SupportThreadService';

const defaultCheckIntervalMs = 5 * 60_000;

export class SupportThreadMonitor {
	private timer: NodeJS.Timeout | null = null;
	private processing = false;

	public constructor(
		private readonly client: SapphireClient,
		private readonly settings: GuildSupportSettingsService,
		private readonly threads: SupportThreadService
	) {}

	public start(intervalMs = defaultCheckIntervalMs) {
		if (this.timer) return;
		this.timer = setInterval(() => void this.processInactiveThreads(), intervalMs);
		void this.processInactiveThreads();
	}

	public stop() {
		if (!this.timer) return;
		clearInterval(this.timer);
		this.timer = null;
	}

	public async handleMessage(message: Message) {
		if (message.author.bot || !message.guildId || !message.channel?.isThread()) return;

		const thread = message.channel;
		if (thread.type !== ChannelType.PublicThread || thread.parent?.type !== ChannelType.GuildForum) return;

		const settings = await this.settings.getSettings(message.guildId);
		if (!settings?.supportForumChannelId || settings.supportForumChannelId !== thread.parentId) return;

		const ownerId =
			thread.ownerId ??
			(await thread
				.fetchOwner()
				.then((owner) => owner?.id)
				.catch(() => null));
		if (!ownerId || ownerId !== message.author.id) return;

		const record = await this.threads.getThread(thread.id);
		if (record?.reminderMessageId) await this.deleteReminderMessage(thread, record.reminderMessageId);

		await this.threads.recordAuthorActivity({
			threadId: thread.id,
			guildId: message.guildId,
			authorId: ownerId,
			timestamp: message.createdAt,
			messageId: message.id
		});
	}

	public async processInactiveThreads() {
		if (this.processing) return;
		this.processing = true;

		try {
			const settingsRows = await this.settings.listConfiguredSupportForums();
			const now = Date.now();

			for (const settings of settingsRows) {
				const reminderCutoff = new Date(now - Math.max(settings.inactivityReminderMinutes, 1) * 60_000);
				const closeCutoff = new Date(now - Math.max(settings.autoCloseMinutes, 1) * 60_000);

				for (const record of await this.threads.findThreadsNeedingReminder(reminderCutoff, { guildId: settings.guildId })) {
					await this.sendReminder(record.threadId, record.authorId, settings.waitingForUpdateTagId).catch((error) => {
						this.client.logger.warn('[SupportThreadMonitor] Failed to send inactivity reminder', error);
					});
				}

				for (const record of await this.threads.findThreadsNeedingAutoClose(closeCutoff, { guildId: settings.guildId })) {
					await this.closeInactiveThread(record.threadId, settings.resolvedTagId).catch((error) => {
						this.client.logger.warn('[SupportThreadMonitor] Failed to auto-close support thread', error);
					});
				}
			}
		} finally {
			this.processing = false;
		}
	}

	private async sendReminder(threadId: string, authorId: string, waitingTagId: string | null) {
		const thread = await this.fetchThread(threadId);
		if (!thread || thread.archived || thread.locked) {
			await this.threads.markThreadClosed(threadId);
			return;
		}

		if (waitingTagId && thread.parent?.type === ChannelType.GuildForum) {
			const tags = [...new Set([...thread.appliedTags, waitingTagId])].slice(-5);
			await thread.setAppliedTags(tags, 'Support thread inactivity reminder.').catch(() => undefined);
		}

		const message = await thread.send(
			componentsV2Send({
				title: 'Still Need Help?',
				description: `<@${authorId}>, this support thread has been inactive. Reply here if you still need help.`,
				variant: 'warning',
				actionRows: [createReminderActionRow()],
				allowedUserId: authorId
			})
		);

		await this.threads.markReminderSent({ threadId, timestamp: new Date(), messageId: message.id });
	}

	private async closeInactiveThread(threadId: string, resolvedTagId: string | null) {
		const thread = await this.fetchThread(threadId);
		if (!thread) {
			await this.threads.markThreadClosed(threadId);
			return;
		}

		if (resolvedTagId && thread.parent?.type === ChannelType.GuildForum) {
			const tags = [...new Set([...thread.appliedTags, resolvedTagId])].slice(-5);
			await thread.setAppliedTags(tags, 'Support thread auto-closed due to inactivity.').catch(() => undefined);
		}

		await thread
			.send(componentsV2Send({ title: 'Thread Closed', description: 'This support thread was closed due to inactivity.', variant: 'warning' }))
			.catch(() => undefined);
		await thread.setLocked(true, 'Support thread auto-closed due to inactivity.').catch(() => undefined);
		await thread.setArchived(true, 'Support thread auto-closed due to inactivity.').catch(() => undefined);
		await this.threads.markThreadClosed(threadId);
	}

	private async fetchThread(threadId: string) {
		const channel = await this.client.channels.fetch(threadId).catch(() => null);
		return channel?.isThread() ? channel : null;
	}

	private async deleteReminderMessage(thread: ThreadChannel, messageId: string) {
		const message = await thread.messages.fetch(messageId).catch(() => null);
		await message?.delete().catch(() => undefined);
	}
}

function createReminderActionRow() {
	return new ActionRowBuilder<ButtonBuilder>()
		.addComponents(new ButtonBuilder().setCustomId(supportReminderButtonCustomId).setLabel('Dismiss Reminder').setStyle(ButtonStyle.Secondary))
		.toJSON() as APIMessageTopLevelComponent;
}
