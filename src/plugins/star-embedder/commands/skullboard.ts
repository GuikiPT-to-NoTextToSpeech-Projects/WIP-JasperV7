import { ApplyOptions } from '@sapphire/decorators';
import { Command, CommandOptionsRunTypeEnum } from '@sapphire/framework';
import { ChannelType, PermissionFlagsBits } from 'discord.js';
import { componentsV2Interaction, type ComponentsV2Options } from '../../core/utils/componentsV2';
import { starEmbedderPermissionPolicies } from '../permissions';
import type { GuildStarEmbedderSettings, StarEmbedderBlacklistEntry } from '../database/schema';

@ApplyOptions<Command.Options>({
	description: 'Manage StarEmbedder skullboard settings.',
	preconditions: [
		{
			name: 'PluginPermission',
			context: {
				permission: 'manage',
				fallbackPolicy: starEmbedderPermissionPolicies.manage,
				errorMessage: 'You need StarEmbedder management access to use this command.'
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
				.setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
				.addSubcommand((subcommand) => subcommand.setName('config-view').setDescription('View the current skullboard configuration.'))
				.addSubcommand((subcommand) =>
					subcommand
						.setName('config-edit')
						.setDescription('Update the skullboard configuration.')
						.addChannelOption((option) =>
							option
								.setName('channel')
								.setDescription('Channel where rendered messages will be reposted.')
								.addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildForum, ChannelType.GuildMedia)
						)
						.addIntegerOption((option) =>
							option.setName('threshold').setDescription('Reaction count required to post.').setMinValue(1).setMaxValue(100)
						)
						.addStringOption((option) =>
							option.setName('emoji').setDescription('Emoji name or Unicode emoji to track.').setMaxLength(128)
						)
				)
				.addSubcommand((subcommand) =>
					subcommand
						.setName('blacklist-add')
						.setDescription('Prevent a channel or category from being tracked.')
						.addChannelOption((option) =>
							option
								.setName('target')
								.setDescription('Channel or category to blacklist.')
								.addChannelTypes(
									ChannelType.GuildText,
									ChannelType.GuildAnnouncement,
									ChannelType.GuildForum,
									ChannelType.GuildMedia,
									ChannelType.GuildVoice,
									ChannelType.GuildStageVoice,
									ChannelType.GuildCategory
								)
								.setRequired(true)
						)
				)
				.addSubcommand((subcommand) =>
					subcommand
						.setName('blacklist-remove')
						.setDescription('Allow a blacklisted channel or category to be tracked again.')
						.addChannelOption((option) =>
							option
								.setName('target')
								.setDescription('Channel or category to remove from the blacklist.')
								.addChannelTypes(
									ChannelType.GuildText,
									ChannelType.GuildAnnouncement,
									ChannelType.GuildForum,
									ChannelType.GuildMedia,
									ChannelType.GuildVoice,
									ChannelType.GuildStageVoice,
									ChannelType.GuildCategory
								)
								.setRequired(true)
						)
				)
				.addSubcommand((subcommand) => subcommand.setName('blacklist-list').setDescription('Show blacklisted channels and categories.'))
				.addSubcommand((subcommand) =>
					subcommand
						.setName('force-post')
						.setDescription('Force-post a message to the skullboard.')
						.addStringOption((option) => option.setName('message-link').setDescription('Discord message link.').setRequired(true))
				)
				.addSubcommand((subcommand) =>
					subcommand
						.setName('update')
						.setDescription('Re-render an existing skullboard post.')
						.addStringOption((option) =>
							option.setName('message-link').setDescription('Original or skullboard message link.').setRequired(true)
						)
				)
				.addSubcommand((subcommand) => subcommand.setName('ping').setDescription('Show StarEmbedder latency.'))
		);
	}

	public override async chatInputRun(interaction: Command.ChatInputCommandInteraction) {
		if (!interaction.inCachedGuild()) {
			return interaction.reply(
				componentsV2Interaction({ title: 'StarEmbedder', description: 'This command can only be used in a server.', ephemeral: true })
			);
		}

		const subcommand = interaction.options.getSubcommand(true);
		switch (subcommand) {
			case 'config-view':
				return interaction.reply(componentsV2Interaction({ ...(await this.renderConfig(interaction.guildId)), ephemeral: true }));
			case 'config-edit':
				return interaction.reply(componentsV2Interaction({ ...(await this.editConfig(interaction)), ephemeral: true }));
			case 'blacklist-add':
				return interaction.reply(componentsV2Interaction({ ...(await this.addBlacklist(interaction)), ephemeral: true }));
			case 'blacklist-remove':
				return interaction.reply(componentsV2Interaction({ ...(await this.removeBlacklist(interaction)), ephemeral: true }));
			case 'blacklist-list':
				return interaction.reply(
					componentsV2Interaction({ ...(await this.renderBlacklist(interaction.guildId, interaction.guild)), ephemeral: true })
				);
			case 'force-post':
				return this.forcePost(interaction);
			case 'update':
				return this.updatePost(interaction);
			case 'ping':
				return interaction.reply(
					componentsV2Interaction({
						title: 'StarEmbedder',
						lines: [`WebSocket: ${Math.round(this.container.client.ws.ping)}ms`],
						ephemeral: true
					})
				);
			default:
				return interaction.reply(componentsV2Interaction({ title: 'StarEmbedder', description: 'Unknown subcommand.', ephemeral: true }));
		}
	}

	private async renderConfig(guildId: string): Promise<ComponentsV2Options> {
		const service = this.container.services.starEmbedder!.skullboard;
		const settings = await service.getOrCreateSettings(guildId);
		const blacklist = await service.listBlacklist(guildId);
		return formatConfig(settings, blacklist);
	}

	private async editConfig(interaction: Command.ChatInputCommandInteraction<'cached'>): Promise<ComponentsV2Options> {
		const service = this.container.services.starEmbedder!.skullboard;
		const channel = interaction.options.getChannel('channel');
		const threshold = interaction.options.getInteger('threshold');
		const emoji = interaction.options.getString('emoji')?.trim();
		const updates: Partial<Pick<GuildStarEmbedderSettings, 'skullboardChannelId' | 'skullThreshold' | 'skullEmoji'>> = {};
		if (channel) updates.skullboardChannelId = channel.id;
		if (threshold !== null) updates.skullThreshold = threshold;
		if (emoji) updates.skullEmoji = emoji;

		const settings = Object.keys(updates).length
			? await service.updateSettings(interaction.guildId, updates)
			: await service.getOrCreateSettings(interaction.guildId);
		const blacklist = await service.listBlacklist(interaction.guildId);
		return { ...formatConfig(settings, blacklist), title: Object.keys(updates).length ? 'StarEmbedder Updated' : 'StarEmbedder Configuration' };
	}

	private async addBlacklist(interaction: Command.ChatInputCommandInteraction<'cached'>): Promise<ComponentsV2Options> {
		const target = interaction.options.getChannel('target', true);
		const type = target.type === ChannelType.GuildCategory ? 'category' : 'channel';
		const created = await this.container.services.starEmbedder!.skullboard.addBlacklistEntry(interaction.guildId, target.id, type);
		return created
			? { title: 'StarEmbedder Blacklist', description: `<#${target.id}> is now ignored by the skullboard.`, variant: 'success' }
			: { title: 'StarEmbedder Blacklist', description: `<#${target.id}> was already blacklisted.`, variant: 'warning' };
	}

	private async removeBlacklist(interaction: Command.ChatInputCommandInteraction<'cached'>): Promise<ComponentsV2Options> {
		const target = interaction.options.getChannel('target', true);
		const removed = await this.container.services.starEmbedder!.skullboard.removeBlacklistEntry(interaction.guildId, target.id);
		return removed
			? { title: 'StarEmbedder Blacklist', description: `<#${target.id}> will be tracked again.`, variant: 'success' }
			: { title: 'StarEmbedder Blacklist', description: `<#${target.id}> was not blacklisted.`, variant: 'warning' };
	}

	private async renderBlacklist(guildId: string, guild: Command.ChatInputCommandInteraction<'cached'>['guild']): Promise<ComponentsV2Options> {
		const entries = await this.container.services.starEmbedder!.skullboard.listBlacklist(guildId);
		const channels = entries.filter((entry) => entry.type === 'channel');
		const categories = entries.filter((entry) => entry.type === 'category');
		return {
			title: 'StarEmbedder Blacklist',
			lines: [
				`Channels:\n${channels.length ? channels.map((entry) => `- <#${entry.entryId}>`).join('\n') : '- None'}`,
				`Categories:\n${categories.length ? categories.map((entry) => `- ${guild.channels.cache.get(entry.entryId)?.name ?? entry.entryId}`).join('\n') : '- None'}`
			]
		};
	}

	private async forcePost(interaction: Command.ChatInputCommandInteraction<'cached'>) {
		await interaction.deferReply({ ephemeral: true });
		const parsed = parseMessageLink(interaction.options.getString('message-link', true));
		if (!parsed) return interaction.editReply('Invalid message link.');
		if (parsed.guildId !== interaction.guildId) return interaction.editReply('That message belongs to another server.');

		const service = this.container.services.starEmbedder!.skullboard;
		const settings = await service.getSettings(interaction.guildId);
		if (!settings?.skullboardChannelId) return interaction.editReply('StarEmbedder is not configured yet.');

		const sourceChannel =
			interaction.guild.channels.cache.get(parsed.channelId) ?? (await interaction.guild.channels.fetch(parsed.channelId).catch(() => null));
		if (!sourceChannel?.isTextBased() || !('messages' in sourceChannel)) return interaction.editReply('Could not access that channel.');

		const message = await sourceChannel.messages.fetch({ message: parsed.messageId, force: true }).catch(() => null);
		if (!message) return interaction.editReply('Could not fetch that message.');

		const reactionCount = message.reactions.cache.find((reaction) => reaction.emoji.name === settings.skullEmoji)?.count ?? 1;
		const messageId = await service.executeSkullboardPost({ message, guild: interaction.guild, settings, reactionCount, skipDb: true });
		return interaction.editReply(
			`Posted to <#${settings.skullboardChannelId}>: https://discord.com/channels/${interaction.guildId}/${settings.skullboardChannelId}/${messageId}`
		);
	}

	private async updatePost(interaction: Command.ChatInputCommandInteraction<'cached'>) {
		await interaction.deferReply({ ephemeral: true });
		const parsed = parseMessageLink(interaction.options.getString('message-link', true));
		if (!parsed) return interaction.editReply('Invalid message link.');
		if (parsed.guildId !== interaction.guildId) return interaction.editReply('That message belongs to another server.');

		const service = this.container.services.starEmbedder!.skullboard;
		const settings = await service.getSettings(interaction.guildId);
		if (!settings?.skullboardChannelId) return interaction.editReply('StarEmbedder is not configured yet.');

		const result = await service.updateSkullboardPost({ messageId: parsed.messageId, guild: interaction.guild, settings });
		if (result.status === 'not_found') return interaction.editReply('No skullboard entry was found for that message.');
		if (result.status === 'skullboard_deleted') return interaction.editReply('The skullboard post appears to have been deleted.');
		return interaction.editReply(
			`Updated: https://discord.com/channels/${interaction.guildId}/${settings.skullboardChannelId}/${result.skullboardMessageId}`
		);
	}
}

function formatConfig(settings: GuildStarEmbedderSettings, blacklist: StarEmbedderBlacklistEntry[]): ComponentsV2Options {
	return {
		title: 'StarEmbedder Configuration',
		lines: [
			`Channel: ${settings.skullboardChannelId ? `<#${settings.skullboardChannelId}>` : 'not set'}`,
			`Threshold: ${settings.skullThreshold}`,
			`Emoji: ${settings.skullEmoji}`,
			`Blacklisted entries: ${blacklist.length}`
		]
	};
}

function parseMessageLink(link: string) {
	const match = link.match(/^https?:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/channels\/(\d+)\/(\d+)\/(\d+)/);
	if (!match) return null;
	return { guildId: match[1], channelId: match[2], messageId: match[3] };
}
