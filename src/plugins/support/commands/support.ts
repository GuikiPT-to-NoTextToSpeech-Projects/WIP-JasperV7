import { ApplyOptions } from '@sapphire/decorators';
import { Command, CommandOptionsRunTypeEnum } from '@sapphire/framework';
import { ApplicationIntegrationType, ChannelType, InteractionContextType } from 'discord.js';
import { componentsV2Edit, componentsV2Interaction } from '../../core/utils/componentsV2';

@ApplyOptions<Command.Options>({
	description: 'Support maintenance utilities.',
	preconditions: [
		{
			name: 'PluginPermission',
			context: {
				permission: 'maintenance',
				errorMessage: 'You need support maintenance access to run this command.'
			}
		}
	],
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
				.addSubcommand((subcommand) =>
					subcommand
						.setName('clean-inactive-threads-db')
						.setDescription('Prune stale support thread tracking records.')
						.addBooleanOption((option) => option.setName('ephemeral').setDescription('Reply privately. Defaults to true.'))
				)
		);
	}

	public override async chatInputRun(interaction: Command.ChatInputCommandInteraction) {
		if (!interaction.guildId)
			return interaction.reply(componentsV2Interaction({ title: 'Support', description: 'Guild only.', ephemeral: true }));
		const ephemeral = interaction.options.getBoolean('ephemeral') ?? true;
		await interaction.deferReply({ ephemeral });

		const settings = await this.container.services.support!.settings.getSettings(interaction.guildId);
		let scanned = 0;
		let pruned = 0;
		let cursor: string | null = null;

		while (true) {
			const rows = await this.container.services.support!.threads.listTrackedThreads({ cursor, batchSize: 100 });
			if (rows.length === 0) break;

			for (const row of rows) {
				scanned += 1;
				const channel = await this.container.client.channels.fetch(row.threadId).catch(() => null);
				const stale =
					!channel ||
					!channel.isThread() ||
					channel.guildId !== interaction.guildId ||
					channel.archived ||
					channel.locked ||
					(settings?.supportForumChannelId
						? channel.parentId !== settings.supportForumChannelId
						: channel.parent?.type !== ChannelType.GuildForum);

				if (stale) {
					await this.container.services.support!.threads.markThreadClosed(row.threadId);
					pruned += 1;
				}
			}

			cursor = rows.at(-1)?.threadId ?? null;
			if (!cursor || rows.length < 100) break;
		}

		return interaction.editReply(
			componentsV2Edit({ title: 'Support Cleanup', description: `Scanned ${scanned} tracked thread(s); pruned ${pruned}.` })
		);
	}
}
