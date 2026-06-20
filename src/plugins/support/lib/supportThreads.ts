import type { Command } from '@sapphire/framework';
import { ChannelType, type ChatInputCommandInteraction, type ThreadChannel } from 'discord.js';
import { componentsV2Interaction, type ComponentsV2Options } from '../../core/utils/componentsV2';
import type { SupportTag } from '../database/schema';
import { buildSupportTagInteractionReply, createLegacySupportTagMessageData, type SupportTagMessageData } from './supportTagMessages';

export interface SupportThreadAccess {
	thread: ThreadChannel;
	threadOwnerId: string | null;
}

export async function ensureSupportForumThread(
	command: Command,
	interaction: ChatInputCommandInteraction
): Promise<SupportThreadAccess | ComponentsV2Options> {
	if (!interaction.guildId) return { title: 'Support', description: 'This command can only be used inside a server.' };
	if (!interaction.channel?.isThread() || interaction.channel.type !== ChannelType.PublicThread) {
		return { title: 'Support', description: 'This command can only be used inside a support forum thread.' };
	}

	const thread = interaction.channel;
	if (thread.parent?.type !== ChannelType.GuildForum)
		return { title: 'Support', description: 'This command can only be used inside a forum thread.' };

	const settings = await command.container.services.support!.settings.getSettings(interaction.guildId);
	if (!settings?.supportForumChannelId) return { title: 'Support', description: 'Support forum settings are not configured yet.' };
	if (settings.supportForumChannelId !== thread.parentId) return { title: 'Support', description: 'This is not the configured support forum.' };

	const threadOwnerId =
		thread.ownerId ??
		(await thread
			.fetchOwner()
			.then((owner) => owner?.id)
			.catch(() => null));
	return { thread, threadOwnerId };
}

export function isSupportThreadAccess(value: SupportThreadAccess | ComponentsV2Options): value is SupportThreadAccess {
	return 'thread' in value;
}

export function buildSupportTagMessage(tag: SupportTag, userId: string | null): ComponentsV2Options {
	return {
		title: tag.title ?? tag.name,
		description: userId ? `<@${userId}>\n\n${tag.content}` : tag.content,
		image: tag.imageUrl ?? undefined,
		lines: tag.footer ? [`-# ${tag.footer}`] : undefined,
		allowedUserId: userId ?? undefined
	};
}

export function buildSupportTagEditableMessageData(tag: SupportTag): SupportTagMessageData {
	return tag.messageData ?? createLegacySupportTagMessageData(tag);
}

export async function replyWithSupportTag(command: Command, interaction: ChatInputCommandInteraction, tagName: string) {
	if (!interaction.guildId) {
		return interaction.reply(
			componentsV2Interaction({ title: 'Support', description: 'This command can only be used inside a server.', ephemeral: true })
		);
	}

	const access = await ensureSupportForumThread(command, interaction);
	if (!isSupportThreadAccess(access)) return interaction.reply(componentsV2Interaction({ ...access, ephemeral: true }));

	const tag = await command.container.services.support!.tags.findTagByName(interaction.guildId, tagName);
	if (!tag) {
		return interaction.reply(
			componentsV2Interaction({
				title: 'Support Tag Missing',
				description: `The \`${tagName}\` tag does not exist yet. Create it with \`/tag create\`.`,
				ephemeral: true
			})
		);
	}

	await command.container.services.support!.tags.markUsed(tag);
	return interaction.reply(buildSupportTagInteractionReply(tag, access.threadOwnerId));
}
