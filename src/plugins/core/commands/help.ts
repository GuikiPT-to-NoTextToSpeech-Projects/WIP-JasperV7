import { ApplyOptions } from '@sapphire/decorators';
import { Args, Command } from '@sapphire/framework';
import type { AutocompleteInteraction, Message } from 'discord.js';
import { DefaultPrefix } from '../../../lib/constants';
import { componentsV2Interaction, componentsV2Message, type ComponentsV2Options } from '../utils/componentsV2';

@ApplyOptions<Command.Options>({
	description: 'Look up usage details for Jasper commands.'
})
export class UserCommand extends Command {
	public override registerApplicationCommands(registry: Command.Registry) {
		registry.registerChatInputCommand((builder) =>
			builder
				.setName(this.name)
				.setDescription(this.description)
				.addStringOption((option) => option.setName('command').setDescription('Command to look up.').setAutocomplete(true))
				.addBooleanOption((option) => option.setName('ephemeral').setDescription('Whether only you can see the response.'))
		);
	}

	public override autocompleteRun(interaction: AutocompleteInteraction) {
		const query = String(interaction.options.getFocused() ?? '').toLowerCase();
		const choices = this.getVisibleCommands()
			.filter((command) => command.name.includes(query) || command.description.toLowerCase().includes(query))
			.slice(0, 25)
			.map((command) => ({ name: `${command.name} - ${command.description}`, value: command.name }));

		return interaction.respond(choices);
	}

	public override async messageRun(message: Message, args: Args) {
		const query = await args.rest('string').catch(() => '');
		return message.reply(componentsV2Message(await this.renderHelp(query, message.guildId)));
	}

	public override async chatInputRun(interaction: Command.ChatInputCommandInteraction) {
		const query = interaction.options.getString('command') ?? '';
		const ephemeral = interaction.options.getBoolean('ephemeral') ?? true;
		return interaction.reply(componentsV2Interaction({ ...(await this.renderHelp(query, interaction.guildId)), ephemeral }));
	}

	private async renderHelp(query: string, guildId: string | null): Promise<ComponentsV2Options> {
		const prefix = guildId ? ((await this.container.services.guildConfig?.config.getPrefix(guildId)) ?? DefaultPrefix) : DefaultPrefix;
		const commands = this.getVisibleCommands();
		const normalized = query.trim().toLowerCase();

		if (normalized) {
			const command = commands.find((entry) => entry.name === normalized || entry.aliases.includes(normalized));
			if (!command) {
				return {
					title: 'Help',
					description: `No command found for \`${query}\`.`
				};
			}

			return {
				title: `Help: ${command.name}`,
				description: command.description,
				lines: [
					command.supportsChatInputCommands() ? `Slash: \`/${command.name}\`` : null,
					command.supportsMessageCommands() ? `Message: \`${prefix}${command.name}\`` : null,
					command.aliases.length > 0 ? `Aliases: ${command.aliases.map((alias) => `\`${alias}\``).join(', ')}` : null
				].filter((line): line is string => Boolean(line))
			};
		}

		return {
			title: 'Help',
			description: `Use \`${prefix}help <command>\` or \`/help command:<command>\` for details.`,
			lines: commands.map((command) => `**${command.name}**\n${command.description}`)
		};
	}

	private getVisibleCommands() {
		return [...this.container.stores.get('commands').values()]
			.filter((command) => command.enabled && !command.name.startsWith('_'))
			.sort((a, b) => a.name.localeCompare(b.name));
	}
}
