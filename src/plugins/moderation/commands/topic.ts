import { ApplyOptions } from '@sapphire/decorators';
import { Command, CommandOptionsRunTypeEnum } from '@sapphire/framework';
import type { GuildTextBasedChannel } from 'discord.js';
import { componentsV2Interaction } from '../../core/utils/componentsV2';

@ApplyOptions<Command.Options>({
	description: 'Send a random configured discussion topic.',
	preconditions: [
		{
			name: 'PluginPermission',
			context: {
				permission: 'topics',
				errorMessage: 'You need an allowed admin or staff role to use topics.'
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
				componentsV2Interaction({ title: 'Topic', description: 'This command can only be used in a server text channel.', ephemeral: true })
			);
		}

		const topic = await this.container.services.moderation!.topics.getRandomTopic(interaction.guildId);
		if (!topic)
			return interaction.reply(componentsV2Interaction({ title: 'Topic', description: 'No topics are configured yet.', ephemeral: true }));

		await (interaction.channel as GuildTextBasedChannel).send({ content: `## ${topic.value}` });
		return interaction.reply(componentsV2Interaction({ title: 'Topic', description: 'Topic sent.', ephemeral: true }));
	}
}
