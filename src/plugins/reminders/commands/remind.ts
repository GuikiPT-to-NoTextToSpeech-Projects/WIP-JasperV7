import { ApplyOptions } from '@sapphire/decorators';
import { Args, Command } from '@sapphire/framework';
import type { Message } from 'discord.js';
import { DefaultPrefix } from '../../../lib/constants';
import { componentsV2Interaction, componentsV2Message, type ComponentsV2Options } from '../../core/utils/componentsV2';
import { getReminderTimeValidationMessage, parseReminderTime, parseTimeAndMessage } from '../lib/reminderTime';

@ApplyOptions<Command.Options>({
	aliases: ['reminder'],
	description: 'Set a reminder for yourself.'
})
export class UserCommand extends Command {
	public override registerApplicationCommands(registry: Command.Registry) {
		registry.registerChatInputCommand((builder) =>
			builder
				.setName(this.name)
				.setDescription(this.description)
				.addStringOption((option) => option.setName('when').setDescription('When to remind you, for example "in 1 hour".').setRequired(true))
				.addStringOption((option) =>
					option.setName('message').setDescription('What to remind you about.').setRequired(true).setMaxLength(1000)
				)
		);
	}

	public override async chatInputRun(interaction: Command.ChatInputCommandInteraction) {
		const when = interaction.options.getString('when', true);
		const reminderMessage = interaction.options.getString('message', true).trim();
		const parsed = parseReminderTime(when);

		if (!parsed) {
			return interaction.reply(
				componentsV2Interaction({
					title: 'Reminder',
					description: getReminderTimeValidationMessage(when) ?? 'Use a time like `in 30 minutes`, `2 hours`, or `1 day`.',
					ephemeral: true
				})
			);
		}

		if (!reminderMessage) {
			return interaction.reply(
				componentsV2Interaction({ title: 'Reminder', description: 'Please provide a reminder message.', ephemeral: true })
			);
		}

		return interaction.reply(
			componentsV2Interaction({
				...(await this.createReminder(interaction.user.id, interaction.guildId, interaction.channelId, reminderMessage, parsed.remindAt)),
				ephemeral: true
			})
		);
	}

	public override async messageRun(message: Message, args: Args) {
		const content = await args.rest('string').catch(() => '');
		const parsed = parseTimeAndMessage(content);

		if (!parsed) {
			const prefix = message.guildId
				? ((await this.container.services.guildConfig?.config.getPrefix(message.guildId)) ?? DefaultPrefix)
				: DefaultPrefix;
			return message.reply(
				componentsV2Message({
					title: 'Reminder',
					description: `Usage: \`${prefix}remind in 1 hour check the server\``
				})
			);
		}

		return message.reply(
			componentsV2Message(
				await this.createReminder(message.author.id, message.guildId, message.channelId, parsed.message, parsed.time.remindAt)
			)
		);
	}

	private async createReminder(
		userId: string,
		guildId: string | null,
		channelId: string,
		message: string,
		remindAt: Date
	): Promise<ComponentsV2Options> {
		try {
			const reminder = await this.container.services.reminders!.reminders.createReminder({
				userId,
				guildId,
				channelId,
				message,
				remindAt
			});

			return {
				title: 'Reminder Set',
				description: `You asked me to remind you about:\n> ${message}`,
				lines: [`${reminder.uuid} - <t:${Math.floor(remindAt.getTime() / 1000)}:R>`, 'Delivery will try DM first, then this channel.']
			};
		} catch (error) {
			this.container.logger.error('Error creating reminder', error);
			return { title: 'Reminder', description: 'An error occurred while creating your reminder.' };
		}
	}
}
