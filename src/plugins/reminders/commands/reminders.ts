import { ApplyOptions } from '@sapphire/decorators';
import { Args, Command } from '@sapphire/framework';
import type { Message } from 'discord.js';
import { componentsV2Interaction, componentsV2Message, type ComponentsV2Options } from '../../core/utils/componentsV2';
import { getReminderTimeValidationMessage, parseReminderTime, parseTimeAndMessage } from '../lib/reminderTime';

@ApplyOptions<Command.Options>({
	aliases: ['reminder-list'],
	description: 'Manage your reminders.'
})
export class UserCommand extends Command {
	public override registerApplicationCommands(registry: Command.Registry) {
		registry.registerChatInputCommand((builder) =>
			builder
				.setName(this.name)
				.setDescription(this.description)
				.addSubcommand((subcommand) => subcommand.setName('list').setDescription('List your active reminders.'))
				.addSubcommand((subcommand) =>
					subcommand
						.setName('delete')
						.setDescription('Delete one of your reminders.')
						.addStringOption((option) => option.setName('id').setDescription('The reminder id.').setRequired(true))
				)
				.addSubcommand((subcommand) =>
					subcommand
						.setName('edit')
						.setDescription('Edit one of your reminders.')
						.addStringOption((option) => option.setName('id').setDescription('The reminder id.').setRequired(true))
						.addStringOption((option) => option.setName('when').setDescription('New time, for example "in 1 hour".'))
						.addStringOption((option) => option.setName('message').setDescription('New reminder message.').setMaxLength(1000))
				)
		);
	}

	public override async messageRun(message: Message, args: Args) {
		const action = (await args.pick('string').catch(() => 'list')).toLowerCase();

		if (action === 'list') {
			return message.reply(componentsV2Message(await this.renderReminderList(message.author.id, message.guildId)));
		}

		if (action === 'delete' || action === 'remove') {
			const uuid = await args.pick('string').catch(() => null);
			return message.reply(componentsV2Message(await this.deleteReminder(message.author.id, uuid)));
		}

		if (action === 'edit') {
			const uuid = await args.pick('string').catch(() => null);
			const input = await args.rest('string').catch(() => '');
			return message.reply(componentsV2Message(await this.editReminderFromText(message.author.id, uuid, input)));
		}

		return message.reply(
			componentsV2Message({
				title: 'Reminders',
				description: 'Use `list`, `delete <id>`, or `edit <id> <time> to <message>`.'
			})
		);
	}

	public override async chatInputRun(interaction: Command.ChatInputCommandInteraction) {
		const subcommand = interaction.options.getSubcommand(true);

		if (subcommand === 'list') {
			return interaction.reply(
				componentsV2Interaction({ ...(await this.renderReminderList(interaction.user.id, interaction.guildId)), ephemeral: true })
			);
		}

		if (subcommand === 'delete') {
			return interaction.reply(
				componentsV2Interaction({
					...(await this.deleteReminder(interaction.user.id, interaction.options.getString('id', true))),
					ephemeral: true
				})
			);
		}

		return interaction.reply(
			componentsV2Interaction({
				...(await this.editReminderFromOptions(
					interaction.user.id,
					interaction.options.getString('id', true),
					interaction.options.getString('when'),
					interaction.options.getString('message')
				)),
				ephemeral: true
			})
		);
	}

	private async renderReminderList(userId: string, guildId: string | null): Promise<ComponentsV2Options> {
		const rows = await this.container.services.reminders!.reminders.listActiveReminders(userId, guildId);

		if (rows.length === 0) {
			return {
				title: 'Reminders',
				description: 'You do not have any active reminders.'
			};
		}

		return {
			title: 'Reminders',
			description: 'Your next active reminders.',
			lines: rows.map((reminder) => `**${reminder.uuid}**\n<t:${Math.floor(reminder.remindAt.getTime() / 1000)}:R> - ${reminder.message}`)
		};
	}

	private async deleteReminder(userId: string, uuid: string | null): Promise<ComponentsV2Options> {
		if (!uuid) return { title: 'Reminders', description: 'Please provide a reminder id to delete.' };

		const deleted = await this.container.services.reminders!.reminders.deleteReminder(userId, uuid);
		if (!deleted) return { title: 'Reminders', description: 'Reminder not found.' };

		return {
			title: 'Reminder Deleted',
			description: `Reminder \`${deleted.uuid}\` has been deleted.`
		};
	}

	private async editReminderFromOptions(userId: string, uuid: string, when: string | null, message: string | null): Promise<ComponentsV2Options> {
		if (!when && !message) return { title: 'Reminders', description: 'Please provide a new time or message.' };

		const parsedTime = when ? parseReminderTime(when) : null;
		if (when && !parsedTime) return { title: 'Reminders', description: getReminderTimeValidationMessage(when) ?? 'Invalid reminder time.' };

		return this.updateReminder(userId, uuid, parsedTime?.remindAt, message?.trim() || undefined);
	}

	private async editReminderFromText(userId: string, uuid: string | null, input: string): Promise<ComponentsV2Options> {
		if (!uuid) return { title: 'Reminders', description: 'Please provide a reminder id to edit.' };
		if (!input.trim()) return { title: 'Reminders', description: 'Please provide a new time, message, or both.' };

		const parsed = parseTimeAndMessage(input);
		if (parsed) return this.updateReminder(userId, uuid, parsed.time.remindAt, parsed.message);

		const parsedTime = parseReminderTime(input);
		if (parsedTime) return this.updateReminder(userId, uuid, parsedTime.remindAt, undefined);

		return this.updateReminder(userId, uuid, undefined, input.trim());
	}

	private async updateReminder(
		userId: string,
		uuid: string,
		remindAt: Date | undefined,
		message: string | undefined
	): Promise<ComponentsV2Options> {
		const updated = await this.container.services.reminders!.reminders.updateReminder(userId, uuid, { remindAt, message });
		if (!updated) return { title: 'Reminders', description: 'Reminder not found.' };

		return {
			title: 'Reminder Updated',
			description: `You asked me to remind you about:\n> ${updated.message}`,
			lines: [`${updated.uuid} - <t:${Math.floor(updated.remindAt.getTime() / 1000)}:R>`]
		};
	}
}
