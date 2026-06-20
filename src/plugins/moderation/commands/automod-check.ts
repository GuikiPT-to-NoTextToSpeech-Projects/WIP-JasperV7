import { ApplyOptions } from '@sapphire/decorators';
import { Command, CommandOptionsRunTypeEnum } from '@sapphire/framework';
import { componentsV2Interaction } from '../../core/utils/componentsV2';

@ApplyOptions<Command.Options>({
	description: 'Check whether content matches loaded automod rules.',
	preconditions: [
		{
			name: 'PluginPermission',
			context: {
				permission: 'automod-check',
				errorMessage: 'You need staff or admin access to use automod-check.'
			}
		},
		{
			name: 'JasperCooldown',
			context: {
				bucket: 'automod-check',
				limit: 10,
				windowSeconds: 30,
				scope: 'user',
				errorMessage: 'Automod checks are rate limited. Try again shortly.'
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
				.addStringOption((option) => option.setName('content').setDescription('Content to check.').setRequired(true).setMaxLength(1000))
				.addBooleanOption((option) => option.setName('ephemeral').setDescription('Show only to you. Defaults to true.'))
		);
	}

	public override async chatInputRun(interaction: Command.ChatInputCommandInteraction) {
		const content = interaction.options.getString('content', true);
		const ephemeral = interaction.options.getBoolean('ephemeral') ?? true;
		const result = this.container.services.moderation!.automod.checkContent(content);
		const lines = result.allMatches
			.slice(0, 10)
			.map(
				(match, index) =>
					`${index + 1}. **${match.matchedRule}** (${match.matchType}) - \`${match.matchedPattern}\`${match.caughtText ? ` - ${match.caughtText}` : ''}`
			);

		return interaction.reply(
			componentsV2Interaction({
				title: result.isBlocked ? 'Automod: Blocked' : result.isAllowed ? 'Automod: Allowed' : 'Automod: Clean',
				description: result.isBlocked
					? `Matched ${result.matchCount} rule(s).`
					: result.isAllowed
						? `Allowed by \`${result.allowedPattern}\`.`
						: 'No loaded automod rules matched this content.',
				lines,
				ephemeral
			})
		);
	}
}
