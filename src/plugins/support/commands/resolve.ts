import { ApplyOptions } from '@sapphire/decorators';
import { Command, CommandOptionsRunTypeEnum } from '@sapphire/framework';
import { ApplicationIntegrationType, InteractionContextType, MessageFlags } from 'discord.js';
import { componentsV2Edit, componentsV2Interaction, componentsV2Send } from '../../core/utils/componentsV2';
import { ensureSupportForumThread, isSupportThreadAccess } from '../lib/supportThreads';

@ApplyOptions<Command.Options>({
	description: 'Resolve and archive the current support thread.',
	preconditions: [
		{
			name: 'PluginPermission',
			context: {
				permission: 'thread-actions',
				errorMessage: 'You need support thread action access to resolve support threads.'
			}
		}
	],
	requiredClientPermissions: ['SendMessages', 'ManageThreads'],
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
				.addStringOption((option) => option.setName('question').setDescription('Summary of the question.').setMaxLength(1000))
				.addStringOption((option) => option.setName('answer').setDescription('Summary of the answer.').setMaxLength(2000))
		);
	}

	public override async chatInputRun(interaction: Command.ChatInputCommandInteraction) {
		const access = await ensureSupportForumThread(this, interaction);
		if (!isSupportThreadAccess(access)) return interaction.reply(componentsV2Interaction({ ...access, ephemeral: true }));

		await interaction.deferReply({ flags: MessageFlags.Ephemeral });

		const settings = await this.container.services.support!.settings.getSettings(interaction.guildId!);
		const thread = await access.thread.fetch();
		let tags = [...thread.appliedTags];

		if (settings?.waitingForUpdateTagId) tags = tags.filter((tagId) => tagId !== settings.waitingForUpdateTagId);
		if (settings?.resolvedTagId)
			tags = [...new Set([...tags.filter((tagId) => tagId !== settings.resolvedTagId), settings.resolvedTagId])].slice(-5);

		if (settings?.resolvedTagId) await thread.setAppliedTags(tags, `Thread resolved by ${interaction.user.tag}.`).catch(() => undefined);

		const question = interaction.options.getString('question');
		const answer = interaction.options.getString('answer');
		await thread.send(
			componentsV2Send({
				title: 'Thread Resolved',
				description: `Resolved by <@${interaction.user.id}>.`,
				lines: [
					question ? `**Question**\n${question}` : null,
					answer ? `**Answer**\n${answer}` : null,
					'Create a new thread if you need more help.'
				].filter((line): line is string => Boolean(line))
			})
		);

		await thread.setLocked(true, `Thread resolved by ${interaction.user.tag}.`).catch(() => undefined);
		await thread.setArchived(true, `Thread resolved by ${interaction.user.tag}.`).catch(() => undefined);
		await this.container.services.support!.threads.markThreadClosed(thread.id);

		void this.container.services
			.core!.audit.record({
				guildId: interaction.guildId,
				actorId: interaction.user.id,
				action: 'support_thread.resolve',
				targetType: 'thread',
				targetId: thread.id,
				metadata: { questionProvided: Boolean(question), answerProvided: Boolean(answer) }
			})
			.catch(() => undefined);

		return interaction.editReply(componentsV2Edit({ title: 'Resolved', description: 'Thread resolved successfully.' }));
	}
}
