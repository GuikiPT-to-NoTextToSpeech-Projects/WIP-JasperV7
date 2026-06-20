import { ApplyOptions } from '@sapphire/decorators';
import { Command, CommandOptionsRunTypeEnum } from '@sapphire/framework';
import { ApplicationIntegrationType, InteractionContextType, LabelBuilder, ModalBuilder, TextInputBuilder, TextInputStyle } from 'discord.js';
import { evalCodeFieldId, evalModalIdPrefix } from '../lib/eval';

@ApplyOptions<Command.Options>({
	description: 'Execute JavaScript code in the bot process.',
	preconditions: ['OwnerOnly'],
	runIn: [CommandOptionsRunTypeEnum.Dm, CommandOptionsRunTypeEnum.GuildAny]
})
export class UserCommand extends Command {
	public override registerApplicationCommands(registry: Command.Registry) {
		registry.registerChatInputCommand((builder) =>
			builder
				.setName(this.name)
				.setDescription(this.description)
				.setIntegrationTypes([ApplicationIntegrationType.GuildInstall])
				.setContexts([InteractionContextType.BotDM, InteractionContextType.Guild])
				.addBooleanOption((option) => option.setName('ephemeral').setDescription('Show the result only to you. Defaults to true.'))
		);
	}

	public override async chatInputRun(interaction: Command.ChatInputCommandInteraction) {
		const ephemeral = interaction.options.getBoolean('ephemeral') ?? true;
		const modal = new ModalBuilder()
			.setCustomId(`${evalModalIdPrefix}:${interaction.user.id}:${ephemeral ? '1' : '0'}:${Date.now()}`)
			.setTitle('Eval')
			.addLabelComponents(
				new LabelBuilder()
					.setLabel('Code')
					.setTextInputComponent(
						new TextInputBuilder()
							.setCustomId(evalCodeFieldId)
							.setStyle(TextInputStyle.Paragraph)
							.setRequired(true)
							.setMaxLength(4000)
							.setPlaceholder('// Available: client, container, interaction')
					)
			);

		return interaction.showModal(modal);
	}
}
