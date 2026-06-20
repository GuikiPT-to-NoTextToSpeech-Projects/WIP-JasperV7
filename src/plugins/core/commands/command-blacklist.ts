import { Command, CommandOptionsRunTypeEnum } from '@sapphire/framework';
import { InteractionContextType, PermissionFlagsBits, type AutocompleteInteraction } from 'discord.js';
import { componentsV2Interaction } from '../utils/componentsV2';
import { CommandBlacklistValidationError, renderCommandBlacklistEntry } from '../services/CommandBlacklistService';

export class CommandBlacklistCommand extends Command {
	public constructor(context: Command.LoaderContext, options: Command.Options) {
		super(context, {
			...options,
			description: 'Manage per-user command blacklists.',
			runIn: [CommandOptionsRunTypeEnum.GuildAny]
		});
	}

	public override registerApplicationCommands(registry: Command.Registry) {
		registry.registerChatInputCommand((builder) =>
			builder
				.setName('command-blacklist')
				.setDescription(this.description)
				.setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
				.setContexts([InteractionContextType.Guild])
				.addSubcommand((subcommand) =>
					subcommand
						.setName('add')
						.setDescription('Block a user from a command.')
						.addUserOption((option) => option.setName('user').setDescription('User to block.').setRequired(true))
						.addStringOption((option) =>
							option
								.setName('command')
								.setDescription('Command name to block, or * for all commands.')
								.setRequired(true)
								.setAutocomplete(true)
								.setMaxLength(128)
						)
						.addStringOption((option) => option.setName('reason').setDescription('Reason shown to the user.').setMaxLength(512))
				)
				.addSubcommand((subcommand) =>
					subcommand
						.setName('remove')
						.setDescription('Remove a command blacklist entry.')
						.addUserOption((option) => option.setName('user').setDescription('User to unblock.').setRequired(true))
						.addStringOption((option) =>
							option
								.setName('command')
								.setDescription('Command name to unblock, or * for all commands.')
								.setRequired(true)
								.setAutocomplete(true)
								.setMaxLength(128)
						)
				)
				.addSubcommand((subcommand) =>
					subcommand
						.setName('check')
						.setDescription('Check whether a user is blocked from a command.')
						.addUserOption((option) => option.setName('user').setDescription('User to check.').setRequired(true))
						.addStringOption((option) =>
							option
								.setName('command')
								.setDescription('Command name to check, or * for all commands.')
								.setRequired(true)
								.setAutocomplete(true)
								.setMaxLength(128)
						)
				)
				.addSubcommand((subcommand) =>
					subcommand
						.setName('list')
						.setDescription('List command blacklist entries.')
						.addUserOption((option) => option.setName('user').setDescription('Filter by user.'))
						.addStringOption((option) =>
							option.setName('command').setDescription('Filter by command name or *.').setAutocomplete(true).setMaxLength(128)
						)
				)
		);
	}

	public override autocompleteRun(interaction: AutocompleteInteraction) {
		const query = String(interaction.options.getFocused() ?? '').toLowerCase();
		const choices = [
			{ name: '* - all commands', value: '*' },
			...[...this.container.stores.get('commands').values()]
				.filter((command) => command.enabled && !command.name.startsWith('_'))
				.sort((a, b) => a.name.localeCompare(b.name))
				.map((command) => ({ name: `${command.name} - ${command.description}`, value: command.name }))
		]
			.filter((choice) => choice.value.includes(query) || choice.name.toLowerCase().includes(query))
			.slice(0, 25);

		return interaction.respond(choices);
	}

	public override async chatInputRun(interaction: Command.ChatInputCommandInteraction) {
		if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
			return interaction.reply(
				componentsV2Interaction({
					title: 'Command Blacklist',
					description: 'You need Manage Server permission to use this command.',
					ephemeral: true
				})
			);
		}

		try {
			const service = this.container.services.core!.commandBlacklist;
			const subcommand = interaction.options.getSubcommand();

			if (subcommand === 'add') {
				const entry = await service.add({
					guildId: interaction.guildId!,
					userId: interaction.options.getUser('user', true).id,
					commandName: interaction.options.getString('command', true),
					reason: interaction.options.getString('reason'),
					blacklistedBy: interaction.user.id
				});

				void this.container.services
					.core!.audit.record({
						guildId: interaction.guildId,
						actorId: interaction.user.id,
						action: 'command_blacklist.add',
						targetType: 'user',
						targetId: entry.userId,
						metadata: { commandName: entry.commandName, reason: entry.reason }
					})
					.catch(() => undefined);

				return interaction.reply(
					componentsV2Interaction({
						title: 'Command Blacklist',
						description: `Added: ${renderCommandBlacklistEntry(entry)}`,
						ephemeral: true,
						variant: 'success'
					})
				);
			}

			if (subcommand === 'remove') {
				const removed = await service.remove(
					interaction.guildId!,
					interaction.options.getUser('user', true).id,
					interaction.options.getString('command', true)
				);
				if (removed) {
					void this.container.services
						.core!.audit.record({
							guildId: interaction.guildId,
							actorId: interaction.user.id,
							action: 'command_blacklist.remove',
							targetType: 'user',
							targetId: interaction.options.getUser('user', true).id,
							metadata: { commandName: interaction.options.getString('command', true) }
						})
						.catch(() => undefined);
				}

				return interaction.reply(
					componentsV2Interaction({
						title: 'Command Blacklist',
						description: removed ? 'Blacklist entry removed.' : 'No matching blacklist entry was found.',
						ephemeral: true,
						variant: removed ? 'success' : 'warning'
					})
				);
			}

			if (subcommand === 'check') {
				const entry = await service.findMatch(
					interaction.guildId!,
					interaction.options.getUser('user', true).id,
					interaction.options.getString('command', true)
				);
				return interaction.reply(
					componentsV2Interaction({
						title: 'Command Blacklist',
						description: entry ? renderCommandBlacklistEntry(entry) : 'No matching blacklist entry was found.',
						ephemeral: true,
						variant: entry ? 'warning' : 'success'
					})
				);
			}

			const entries = await service.list(interaction.guildId!, {
				userId: interaction.options.getUser('user')?.id,
				commandName: interaction.options.getString('command')
			});
			return interaction.reply(
				componentsV2Interaction({
					title: 'Command Blacklist',
					description: entries.length ? entries.map(renderCommandBlacklistEntry).join('\n') : 'No blacklist entries found.',
					ephemeral: true
				})
			);
		} catch (error) {
			if (error instanceof CommandBlacklistValidationError) {
				return interaction.reply(
					componentsV2Interaction({ title: 'Command Blacklist', description: error.message, ephemeral: true, variant: 'warning' })
				);
			}

			throw error;
		}
	}
}
