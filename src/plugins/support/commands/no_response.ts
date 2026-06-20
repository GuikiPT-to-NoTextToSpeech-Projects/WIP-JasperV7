import { ApplyOptions } from '@sapphire/decorators';
import { Command, CommandOptionsRunTypeEnum } from '@sapphire/framework';
import { ApplicationIntegrationType, InteractionContextType } from 'discord.js';
import { replyWithSupportTag } from '../lib/supportThreads';

@ApplyOptions<Command.Options>({
	description: 'Send the configured no_response support tag in this thread.',
	preconditions: [
		{
			name: 'PluginPermission',
			context: {
				permission: 'thread-actions',
				errorMessage: 'You need support thread action access to use this command.'
			}
		}
	],
	requiredClientPermissions: ['SendMessages'],
	runIn: [CommandOptionsRunTypeEnum.GuildAny]
})
export class UserCommand extends Command {
	public override registerApplicationCommands(registry: Command.Registry) {
		registry.registerChatInputCommand((builder) =>
			builder
				.setName(this.name)
				.setDescription(this.description)
				.setIntegrationTypes([ApplicationIntegrationType.GuildInstall])
				.setContexts([InteractionContextType.Guild])
		);
	}

	public override async chatInputRun(interaction: Command.ChatInputCommandInteraction) {
		return replyWithSupportTag(this, interaction, 'no_response');
	}
}
