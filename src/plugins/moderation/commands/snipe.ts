import { ApplyOptions } from '@sapphire/decorators';
import { Command, CommandOptionsRunTypeEnum } from '@sapphire/framework';
import type { GuildTextBasedChannel } from 'discord.js';
import { componentsV2Interaction, componentsV2Send } from '../../core/utils/componentsV2';
import type { SnipedMessage } from '../services/SnipeManager';

@ApplyOptions<Command.Options>({
	description: 'Show the last recently deleted message in this channel.',
	preconditions: [
		{
			name: 'PluginPermission',
			context: {
				permission: 'snipe',
				errorMessage: 'Snipe is not enabled here or you do not have staff/admin access.'
			}
		}
	],
	requiredClientPermissions: ['SendMessages'],
	runIn: [CommandOptionsRunTypeEnum.GuildAny]
})
export class UserCommand extends Command {
	public override registerApplicationCommands(registry: Command.Registry) {
		registry.registerChatInputCommand((builder) => builder.setName(this.name).setDescription(this.description));
	}

	public override async chatInputRun(interaction: Command.ChatInputCommandInteraction) {
		if (!interaction.guildId || !interaction.channel?.isTextBased()) {
			return interaction.reply(
				componentsV2Interaction({ title: 'Snipe', description: 'This command can only be used in a server text channel.', ephemeral: true })
			);
		}

		const sniped = this.container.services.moderation!.snipe.getLastDeletedMessage(interaction.guildId, interaction.channelId);
		if (!sniped)
			return interaction.reply(
				componentsV2Interaction({ title: 'Snipe', description: 'No recently deleted message was found in this channel.', ephemeral: true })
			);

		await (interaction.channel as GuildTextBasedChannel).send(this.renderSnipe(sniped));
		return interaction.reply(componentsV2Interaction({ title: 'Snipe', description: 'Sniped message posted.', ephemeral: true }));
	}

	private renderSnipe(message: SnipedMessage) {
		const attachmentLines = message.attachments.map(
			(attachment) => `[${attachment.name}](${attachment.url}) (${formatFileSize(attachment.size)})`
		);
		const embedLines = message.embeds.map((embed) => [embed.title, embed.description, embed.url].filter(Boolean).join(' - '));
		return componentsV2Send({
			title: 'Deleted Message',
			description: message.content || '*Message had no text content*',
			lines: [
				attachmentLines.length ? `**Attachments**\n${attachmentLines.join('\n')}` : null,
				embedLines.length ? `**Embeds**\n${embedLines.join('\n')}` : null,
				`-# Original author: <@${message.author.id}> (${message.author.id}) - sent <t:${Math.floor(message.createdAt.getTime() / 1000)}:R>`
			].filter((line): line is string => Boolean(line))
		});
	}
}

function formatFileSize(bytes: number) {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
	return `${Math.round(bytes / (1024 * 1024))} MB`;
}
