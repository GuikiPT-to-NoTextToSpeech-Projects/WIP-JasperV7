import { Command, CommandOptionsRunTypeEnum } from '@sapphire/framework';
import { InteractionContextType, PermissionFlagsBits } from 'discord.js';
import { componentsV2Interaction } from '../utils/componentsV2';

export class AuditLogCommand extends Command {
	public constructor(context: Command.LoaderContext, options: Command.Options) {
		super(context, {
			...options,
			description: 'View recent Jasper audit log entries.',
			runIn: [CommandOptionsRunTypeEnum.GuildAny]
		});
	}

	public override registerApplicationCommands(registry: Command.Registry) {
		registry.registerChatInputCommand((builder) =>
			builder
				.setName('audit-log')
				.setDescription(this.description)
				.setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
				.setContexts([InteractionContextType.Guild])
				.addIntegerOption((option) => option.setName('limit').setDescription('Number of entries to show.').setMinValue(1).setMaxValue(25))
				.addUserOption((option) => option.setName('actor').setDescription('Filter by actor.'))
				.addStringOption((option) => option.setName('action').setDescription('Filter by exact action.').setMaxLength(128))
		);
	}

	public override async chatInputRun(interaction: Command.ChatInputCommandInteraction) {
		if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
			return interaction.reply(
				componentsV2Interaction({
					title: 'Audit Log',
					description: 'You need Manage Server permission to view audit logs.',
					ephemeral: true,
					variant: 'danger'
				})
			);
		}

		const entries = await this.container.services.core!.audit.listRecent({
			guildId: interaction.guildId!,
			actorId: interaction.options.getUser('actor')?.id,
			action: interaction.options.getString('action'),
			limit: interaction.options.getInteger('limit') ?? 10
		});

		return interaction.reply(
			componentsV2Interaction({
				title: 'Audit Log',
				description: entries.length ? `${entries.length} recent audit entr${entries.length === 1 ? 'y' : 'ies'}.` : 'No audit entries found.',
				lines: entries.map(
					(entry) =>
						`**${entry.action}** ${entry.actorId ? `by <@${entry.actorId}>` : 'by system'}${entry.targetType ? ` on ${entry.targetType}${entry.targetId ? `:${entry.targetId}` : ''}` : ''}\n<t:${Math.floor(entry.createdAt.getTime() / 1000)}:R>`
				),
				ephemeral: true
			})
		);
	}
}
