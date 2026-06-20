import { ApplyOptions } from '@sapphire/decorators';
import { Command, CommandOptionsRunTypeEnum } from '@sapphire/framework';
import { AttachmentBuilder, ChannelType, type GuildBasedChannel, type Role, type User } from 'discord.js';
import { DefaultPrefix } from '../../../lib/constants';
import { componentsV2Interaction, type ComponentsV2Options } from '../../core/utils/componentsV2';
import { YouTubeService } from '../../moderation/services/YouTubeService';
import { channelBucketKeys, type ChannelBucketKey } from '../services/GuildChannelSettingsService';
import { roleBucketKeys, type RoleBucketKey } from '../services/GuildRoleSettingsService';
import { userBucketKeys, type UserBucketKey } from '../services/GuildUserSettingsService';

@ApplyOptions<Command.Options>({
	description: 'Configure server-specific Jasper settings.',
	preconditions: [
		{
			name: 'AllowedGuildRoleBuckets',
			context: {
				buckets: ['allowedAdminRoles', 'allowedTagAdminRoles'] as const,
				allowManageGuild: true,
				errorMessage: 'You need an allowed admin role or Manage Server permission to use settings.'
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
				.addSubcommandGroup((group) =>
					group
						.setName('prefixes')
						.setDescription('Configure message command prefixes.')
						.addSubcommand((subcommand) =>
							subcommand
								.setName('set')
								.setDescription('Set or clear the guild prefix.')
								.addStringOption((option) =>
									option.setName('value').setDescription('Prefix value. Leave empty to clear.').setMaxLength(16)
								)
						)
						.addSubcommand((subcommand) => subcommand.setName('view').setDescription('View the current guild prefix.'))
				)
				.addSubcommandGroup((group) =>
					group
						.setName('roles')
						.setDescription('Configure role buckets.')
						.addSubcommand((subcommand) =>
							subcommand
								.setName('add')
								.setDescription('Add a role to a bucket.')
								.addStringOption((option) =>
									option
										.setName('setting')
										.setDescription('Role bucket.')
										.setRequired(true)
										.addChoices(...roleChoices())
								)
								.addRoleOption((option) => option.setName('role').setDescription('Role to add.').setRequired(true))
						)
						.addSubcommand((subcommand) =>
							subcommand
								.setName('remove')
								.setDescription('Remove a role from a bucket.')
								.addStringOption((option) =>
									option
										.setName('setting')
										.setDescription('Role bucket.')
										.setRequired(true)
										.addChoices(...roleChoices())
								)
								.addRoleOption((option) => option.setName('role').setDescription('Role to remove.').setRequired(true))
						)
						.addSubcommand((subcommand) =>
							subcommand
								.setName('list')
								.setDescription('List configured role buckets.')
								.addStringOption((option) =>
									option
										.setName('setting')
										.setDescription('Optional bucket.')
										.addChoices(...roleChoices())
								)
						)
				)
				.addSubcommandGroup((group) =>
					group
						.setName('channels')
						.setDescription('Configure channel buckets.')
						.addSubcommand((subcommand) =>
							subcommand
								.setName('add')
								.setDescription('Add a channel to a bucket.')
								.addStringOption((option) =>
									option
										.setName('setting')
										.setDescription('Channel bucket.')
										.setRequired(true)
										.addChoices(...channelChoices())
								)
								.addChannelOption((option) => option.setName('channel').setDescription('Channel to add.').setRequired(true))
						)
						.addSubcommand((subcommand) =>
							subcommand
								.setName('remove')
								.setDescription('Remove a channel from a bucket.')
								.addStringOption((option) =>
									option
										.setName('setting')
										.setDescription('Channel bucket.')
										.setRequired(true)
										.addChoices(...channelChoices())
								)
								.addChannelOption((option) => option.setName('channel').setDescription('Channel to remove.').setRequired(true))
						)
						.addSubcommand((subcommand) =>
							subcommand
								.setName('list')
								.setDescription('List configured channel buckets.')
								.addStringOption((option) =>
									option
										.setName('setting')
										.setDescription('Optional bucket.')
										.addChoices(...channelChoices())
								)
						)
				)
				.addSubcommandGroup((group) =>
					group
						.setName('users')
						.setDescription('Configure user buckets.')
						.addSubcommand((subcommand) =>
							subcommand
								.setName('add')
								.setDescription('Add a user to a bucket.')
								.addStringOption((option) =>
									option
										.setName('setting')
										.setDescription('User bucket.')
										.setRequired(true)
										.addChoices(...userChoices())
								)
								.addUserOption((option) => option.setName('user').setDescription('User to add.').setRequired(true))
						)
						.addSubcommand((subcommand) =>
							subcommand
								.setName('remove')
								.setDescription('Remove a user from a bucket.')
								.addStringOption((option) =>
									option
										.setName('setting')
										.setDescription('User bucket.')
										.setRequired(true)
										.addChoices(...userChoices())
								)
								.addUserOption((option) => option.setName('user').setDescription('User to remove.').setRequired(true))
						)
						.addSubcommand((subcommand) =>
							subcommand
								.setName('list')
								.setDescription('List configured user buckets.')
								.addStringOption((option) =>
									option
										.setName('setting')
										.setDescription('Optional bucket.')
										.addChoices(...userChoices())
								)
						)
				)
				.addSubcommandGroup((group) =>
					group
						.setName('support')
						.setDescription('Configure support forum behavior.')
						.addSubcommand((subcommand) =>
							subcommand
								.setName('set')
								.setDescription('Update support settings.')
								.addChannelOption((option) =>
									option.setName('forum').setDescription('Support forum channel.').addChannelTypes(ChannelType.GuildForum)
								)
								.addStringOption((option) =>
									option.setName('resolved-tag-id').setDescription('Forum tag id for resolved threads.').setMaxLength(20)
								)
								.addStringOption((option) =>
									option.setName('waiting-tag-id').setDescription('Forum tag id while waiting for user update.').setMaxLength(20)
								)
								.addIntegerOption((option) =>
									option.setName('reminder-minutes').setDescription('Minutes before inactivity reminder.').setMinValue(1)
								)
								.addIntegerOption((option) =>
									option.setName('auto-close-minutes').setDescription('Minutes before auto-close after reminder.').setMinValue(1)
								)
						)
						.addSubcommand((subcommand) => subcommand.setName('view').setDescription('View support settings.'))
				)
				.addSubcommandGroup((group) =>
					group
						.setName('slowmode')
						.setDescription('Configure automatic slowmode.')
						.addSubcommand((subcommand) =>
							subcommand
								.setName('configure')
								.setDescription('Update automatic slowmode settings.')
								.addBooleanOption((option) => option.setName('enabled').setDescription('Enable automatic slowmode.'))
								.addIntegerOption((option) =>
									option.setName('threshold').setDescription('Messages needed to trigger slowmode.').setMinValue(1)
								)
								.addIntegerOption((option) =>
									option.setName('window').setDescription('Message count window in seconds.').setMinValue(1)
								)
								.addIntegerOption((option) =>
									option.setName('cooldown').setDescription('Seconds between slowmode changes.').setMinValue(1)
								)
								.addIntegerOption((option) =>
									option.setName('reset').setDescription('Seconds before slowmode resets.').setMinValue(1)
								)
								.addIntegerOption((option) =>
									option.setName('max').setDescription('Maximum slowmode seconds.').setMinValue(1).setMaxValue(21600)
								)
						)
						.addSubcommand((subcommand) => subcommand.setName('view').setDescription('View automatic slowmode settings.'))
				)
				.addSubcommandGroup((group) =>
					group
						.setName('topics')
						.setDescription('Configure discussion topics.')
						.addSubcommand((subcommand) =>
							subcommand
								.setName('add')
								.setDescription('Add a topic.')
								.addStringOption((option) =>
									option.setName('value').setDescription('Topic text.').setRequired(true).setMaxLength(256)
								)
						)
						.addSubcommand((subcommand) =>
							subcommand
								.setName('remove')
								.setDescription('Remove a topic by id.')
								.addIntegerOption((option) => option.setName('id').setDescription('Topic id.').setRequired(true))
						)
						.addSubcommand((subcommand) => subcommand.setName('list').setDescription('List topics.'))
						.addSubcommand((subcommand) =>
							subcommand
								.setName('import')
								.setDescription('Import topics from a JSON array.')
								.addStringOption((option) =>
									option.setName('payload').setDescription('JSON array of topic strings.').setRequired(true).setMaxLength(4000)
								)
						)
						.addSubcommand((subcommand) => subcommand.setName('export').setDescription('Export topics as JSON.'))
				)
				.addSubcommandGroup((group) =>
					group
						.setName('youtube')
						.setDescription('Configure YouTube subscriber tracking.')
						.addSubcommand((subcommand) =>
							subcommand
								.setName('enable')
								.setDescription('Enable subscriber tracking.')
								.addStringOption((option) => option.setName('url').setDescription('YouTube channel URL.').setRequired(true))
								.addChannelOption((option) =>
									option
										.setName('channel')
										.setDescription('Discord channel to rename.')
										.setRequired(true)
										.addChannelTypes(ChannelType.GuildText, ChannelType.GuildVoice)
								)
								.addIntegerOption((option) =>
									option.setName('interval').setDescription('Update interval in minutes.').setMinValue(5).setMaxValue(1440)
								)
						)
						.addSubcommand((subcommand) => subcommand.setName('disable').setDescription('Disable subscriber tracking.'))
						.addSubcommand((subcommand) => subcommand.setName('view').setDescription('View subscriber tracking settings.'))
						.addSubcommand((subcommand) => subcommand.setName('test').setDescription('Test the configured YouTube channel scrape.'))
						.addSubcommand((subcommand) =>
							subcommand.setName('force-update').setDescription('Force an immediate subscriber count update.')
						)
				)
		);
	}

	public override async chatInputRun(interaction: Command.ChatInputCommandInteraction) {
		if (!interaction.guildId)
			return interaction.reply(componentsV2Interaction({ title: 'Settings', description: 'Settings are guild-only.', ephemeral: true }));

		const group = interaction.options.getSubcommandGroup(true);
		const subcommand = interaction.options.getSubcommand(true);

		if (group === 'prefixes') {
			const result = await this.runPrefixes(interaction, subcommand);
			this.auditSettingsMutation(interaction, group, subcommand);
			return interaction.reply(componentsV2Interaction({ ...result, ephemeral: true }));
		}
		if (group === 'roles') {
			const result = await this.runRoles(interaction, subcommand);
			this.auditSettingsMutation(interaction, group, subcommand, { setting: interaction.options.getString('setting') });
			return interaction.reply(componentsV2Interaction({ ...result, ephemeral: true }));
		}
		if (group === 'channels') {
			const result = await this.runChannels(interaction, subcommand);
			this.auditSettingsMutation(interaction, group, subcommand, { setting: interaction.options.getString('setting') });
			return interaction.reply(componentsV2Interaction({ ...result, ephemeral: true }));
		}
		if (group === 'users') {
			const result = await this.runUsers(interaction, subcommand);
			this.auditSettingsMutation(interaction, group, subcommand, { setting: interaction.options.getString('setting') });
			return interaction.reply(componentsV2Interaction({ ...result, ephemeral: true }));
		}
		if (group === 'support') {
			const result = await this.runSupport(interaction, subcommand);
			this.auditSettingsMutation(interaction, group, subcommand);
			return interaction.reply(componentsV2Interaction({ ...result, ephemeral: true }));
		}
		if (group === 'slowmode') {
			const result = await this.runSlowmode(interaction, subcommand);
			this.auditSettingsMutation(interaction, group, subcommand);
			return interaction.reply(componentsV2Interaction({ ...result, ephemeral: true }));
		}
		if (group === 'topics') return this.runTopics(interaction, subcommand);
		const result = await this.runYouTube(interaction, subcommand);
		this.auditSettingsMutation(interaction, group, subcommand);
		return interaction.reply(componentsV2Interaction({ ...result, ephemeral: true }));
	}

	private async runPrefixes(interaction: Command.ChatInputCommandInteraction, subcommand: string): Promise<ComponentsV2Options> {
		const guildId = interaction.guildId!;
		if (subcommand === 'set') {
			const value = interaction.options.getString('value')?.trim() || null;
			await this.container.services.guildConfig!.config.setPrefix(guildId, value);
			return {
				title: 'Prefix Updated',
				description: value ? `Prefix set to \`${value}\`.` : `Prefix cleared. Default is \`${DefaultPrefix}\`.`
			};
		}

		const prefix = await this.container.services.guildConfig!.config.getPrefix(guildId);
		return { title: 'Prefix', description: prefix ? `Current prefix: \`${prefix}\`.` : `Using default prefix: \`${DefaultPrefix}\`.` };
	}

	private async runRoles(interaction: Command.ChatInputCommandInteraction, subcommand: string) {
		const bucket = interaction.options.getString('setting') as RoleBucketKey | null;
		const role = interaction.options.getRole('role') as Role | null;
		const service = this.container.services.guildConfig!.roles;
		if (subcommand === 'add' && bucket && role) {
			const result = await service.addRole(interaction.guildId!, bucket, role.id);
			return { title: 'Roles', description: result.added ? `Added ${role} to \`${bucket}\`.` : `${role} was already in \`${bucket}\`.` };
		}
		if (subcommand === 'remove' && bucket && role) {
			const result = await service.removeRole(interaction.guildId!, bucket, role.id);
			return { title: 'Roles', description: result.removed ? `Removed ${role} from \`${bucket}\`.` : `${role} was not in \`${bucket}\`.` };
		}

		return this.renderBuckets(
			'Roles',
			bucket ? { [bucket]: await service.listBucket(interaction.guildId!, bucket) } : await service.getAllBuckets(interaction.guildId!),
			(id) => `<@&${id}>`
		);
	}

	private async runChannels(interaction: Command.ChatInputCommandInteraction, subcommand: string) {
		const bucket = interaction.options.getString('setting') as ChannelBucketKey | null;
		const channel = interaction.options.getChannel('channel') as GuildBasedChannel | null;
		const service = this.container.services.guildConfig!.channels;
		if (subcommand === 'add' && bucket && channel) {
			const result = await service.addChannel(interaction.guildId!, bucket, channel.id);
			return {
				title: 'Channels',
				description: result.added ? `Added ${channel} to \`${bucket}\`.` : `${channel} was already in \`${bucket}\`.`
			};
		}
		if (subcommand === 'remove' && bucket && channel) {
			const result = await service.removeChannel(interaction.guildId!, bucket, channel.id);
			return {
				title: 'Channels',
				description: result.removed ? `Removed ${channel} from \`${bucket}\`.` : `${channel} was not in \`${bucket}\`.`
			};
		}

		return this.renderBuckets(
			'Channels',
			bucket ? { [bucket]: await service.listBucket(interaction.guildId!, bucket) } : await service.getAllBuckets(interaction.guildId!),
			(id) => `<#${id}>`
		);
	}

	private async runUsers(interaction: Command.ChatInputCommandInteraction, subcommand: string) {
		const bucket = interaction.options.getString('setting') as UserBucketKey | null;
		const user = interaction.options.getUser('user') as User | null;
		const service = this.container.services.guildConfig!.users;
		if (subcommand === 'add' && bucket && user) {
			const result = await service.addUser(interaction.guildId!, bucket, user.id);
			return { title: 'Users', description: result.added ? `Added ${user} to \`${bucket}\`.` : `${user} was already in \`${bucket}\`.` };
		}
		if (subcommand === 'remove' && bucket && user) {
			const result = await service.removeUser(interaction.guildId!, bucket, user.id);
			return { title: 'Users', description: result.removed ? `Removed ${user} from \`${bucket}\`.` : `${user} was not in \`${bucket}\`.` };
		}

		return this.renderBuckets(
			'Users',
			bucket ? { [bucket]: await service.listBucket(interaction.guildId!, bucket) } : await service.getAllBuckets(interaction.guildId!),
			(id) => `<@${id}>`
		);
	}

	private async runSupport(interaction: Command.ChatInputCommandInteraction, subcommand: string): Promise<ComponentsV2Options> {
		const service = this.container.services.support!.settings;
		if (subcommand === 'set') {
			const updates = {
				supportForumChannelId: interaction.options.getChannel('forum')?.id,
				resolvedTagId: interaction.options.getString('resolved-tag-id') ?? undefined,
				waitingForUpdateTagId: interaction.options.getString('waiting-tag-id') ?? undefined,
				inactivityReminderMinutes: interaction.options.getInteger('reminder-minutes') ?? undefined,
				autoCloseMinutes: interaction.options.getInteger('auto-close-minutes') ?? undefined
			};
			await service.updateSettings(interaction.guildId!, removeUndefined(updates));
			return { title: 'Support Settings', description: 'Support settings updated.' };
		}

		const settings = await service.getOrCreateSettings(interaction.guildId!);
		return {
			title: 'Support Settings',
			lines: [
				`Forum: ${settings.supportForumChannelId ? `<#${settings.supportForumChannelId}>` : 'not set'}`,
				`Resolved tag id: ${settings.resolvedTagId ?? 'not set'}`,
				`Waiting tag id: ${settings.waitingForUpdateTagId ?? 'not set'}`,
				`Reminder: ${settings.inactivityReminderMinutes} minute(s)`,
				`Auto close: ${settings.autoCloseMinutes} minute(s)`
			]
		};
	}

	private async runSlowmode(interaction: Command.ChatInputCommandInteraction, subcommand: string): Promise<ComponentsV2Options> {
		const service = this.container.services.moderation!.slowmode;
		if (subcommand === 'configure') {
			await service.updateSettings(
				interaction.guildId!,
				removeUndefined({
					enabled: interaction.options.getBoolean('enabled') ?? undefined,
					messageThreshold: interaction.options.getInteger('threshold') ?? undefined,
					messageTimeWindow: interaction.options.getInteger('window') ?? undefined,
					cooldownDuration: interaction.options.getInteger('cooldown') ?? undefined,
					resetTime: interaction.options.getInteger('reset') ?? undefined,
					maxSlowmode: interaction.options.getInteger('max') ?? undefined
				})
			);
			await this.container.services.moderation!.slowmodeManager.handleSettingsUpdated(interaction.guildId!);
			return { title: 'Slowmode Settings', description: 'Automatic slowmode settings updated.' };
		}

		const settings = await service.getOrCreateSettings(interaction.guildId!);
		const channels = await this.container.services.guildConfig!.channels.listBucket(interaction.guildId!, 'automaticSlowmodeChannels');
		return {
			title: 'Slowmode Settings',
			lines: [
				`Enabled: ${settings.enabled ? 'yes' : 'no'}`,
				`Threshold: ${settings.messageThreshold} messages / ${settings.messageTimeWindow}s`,
				`Cooldown: ${settings.cooldownDuration}s`,
				`Reset: ${settings.resetTime}s`,
				`Max: ${settings.maxSlowmode}s`,
				`Channels: ${channels.length ? channels.map((id) => `<#${id}>`).join(', ') : 'none'}`
			]
		};
	}

	private async runTopics(interaction: Command.ChatInputCommandInteraction, subcommand: string) {
		const service = this.container.services.moderation!.topics;
		if (subcommand === 'add') {
			const topic = await service.addTopic(interaction.guildId!, interaction.options.getString('value', true));
			this.auditSettingsMutation(interaction, 'topics', subcommand, { topicId: topic.id });
			return interaction.reply(componentsV2Interaction({ title: 'Topics', description: `Added topic #${topic.id}.`, ephemeral: true }));
		}
		if (subcommand === 'remove') {
			const topic = await service.removeTopic(interaction.guildId!, interaction.options.getInteger('id', true));
			if (topic) this.auditSettingsMutation(interaction, 'topics', subcommand, { topicId: topic.id });
			return interaction.reply(
				componentsV2Interaction({ title: 'Topics', description: topic ? `Removed topic #${topic.id}.` : 'Topic not found.', ephemeral: true })
			);
		}
		if (subcommand === 'import') {
			const parsed = parseTopicImportPayload(interaction.options.getString('payload', true));
			if (!parsed) {
				return interaction.reply(
					componentsV2Interaction({
						title: 'Topics',
						description: 'Payload must be valid JSON array of strings.',
						ephemeral: true,
						variant: 'warning'
					})
				);
			}
			if (parsed.length > 200) {
				return interaction.reply(
					componentsV2Interaction({
						title: 'Topics',
						description: 'Topic imports can contain at most 200 topics.',
						ephemeral: true,
						variant: 'warning'
					})
				);
			}
			const created = await service.importTopics(interaction.guildId!, parsed);
			this.auditSettingsMutation(interaction, 'topics', subcommand, { imported: created });
			return interaction.reply(
				componentsV2Interaction({ title: 'Topics', description: `Imported ${created} new topic(s).`, ephemeral: true, variant: 'success' })
			);
		}
		if (subcommand === 'export') {
			const topics = await service.exportTopics(interaction.guildId!);
			return interaction.reply({
				...componentsV2Interaction({ title: 'Topics Exported', description: `Exported ${topics.length} topic(s).`, ephemeral: true }),
				files: [
					new AttachmentBuilder(
						Buffer.from(
							JSON.stringify(
								topics.map((topic) => topic.value),
								null,
								2
							)
						),
						{ name: `topics-${interaction.guildId}.json` }
					)
				]
			});
		}

		const topics = await service.listTopics(interaction.guildId!);
		return interaction.reply(
			componentsV2Interaction({
				title: 'Topics',
				description: topics.length ? `${topics.length} configured topic(s).` : 'No topics configured.',
				lines: topics.slice(0, 25).map((topic) => `#${topic.id}: ${topic.value}`),
				ephemeral: true
			})
		);
	}

	private async runYouTube(interaction: Command.ChatInputCommandInteraction, subcommand: string): Promise<ComponentsV2Options> {
		const settings = this.container.services.moderation!.youtube;
		const service = this.container.services.moderation!.youtubeService;
		if (subcommand === 'enable') {
			const url = interaction.options.getString('url', true);
			if (!YouTubeService.isValidYouTubeChannelUrl(url))
				return { title: 'YouTube', description: 'That does not look like a supported YouTube channel URL.' };
			const interval = interaction.options.getInteger('interval') ?? 30;
			if (!settings.isValidInterval(interval)) return { title: 'YouTube', description: 'Interval must be between 5 and 1440 minutes.' };
			await settings.enableTracking(interaction.guildId!, url, interaction.options.getChannel('channel', true).id, interval);
			return { title: 'YouTube', description: 'YouTube tracking enabled.' };
		}
		if (subcommand === 'disable') {
			await settings.disableTracking(interaction.guildId!);
			return { title: 'YouTube', description: 'YouTube tracking disabled.' };
		}
		if (subcommand === 'test') {
			const row = await settings.getSettings(interaction.guildId!);
			if (!row?.youtubeChannelUrl) return { title: 'YouTube', description: 'YouTube tracking is not configured.' };
			const metadata = await YouTubeService.fetchChannelMetadata(row.youtubeChannelUrl);
			return {
				title: 'YouTube Test',
				lines: [`Channel: ${metadata?.channelName ?? 'unknown'}`, `Subscribers: ${metadata?.subscriberCount ?? 'unknown'}`]
			};
		}
		if (subcommand === 'force-update') {
			const cooldown = this.container.services.core!.rateLimits.consume({
				bucket: 'settings.youtube.force_update',
				key: `guild:${interaction.guildId}`,
				limit: 1,
				windowMs: 300_000
			});
			if (!cooldown.allowed) {
				return {
					title: 'YouTube',
					description: `Slow down. Try forcing an update again in ${Math.ceil(cooldown.retryAfterMs / 1000)} second(s).`
				};
			}

			return { title: 'YouTube', description: (await service.forceUpdate(interaction.guildId!)).message };
		}

		const status = await service.getTrackingStatus(interaction.guildId!);
		return {
			title: 'YouTube Settings',
			lines: [
				`Enabled: ${status.isEnabled ? 'yes' : 'no'}`,
				`Tracking loop: ${status.isTracking ? 'running' : 'stopped'}`,
				`URL: ${status.settings?.youtubeChannelUrl ?? 'not set'}`,
				`Discord channel: ${status.settings?.discordChannelId ? `<#${status.settings.discordChannelId}>` : 'not set'}`,
				`Last count: ${status.settings?.lastSubCount ?? 'unknown'}`,
				status.nextUpdate ? `Next update: <t:${Math.floor(status.nextUpdate.getTime() / 1000)}:R>` : 'Next update: unknown'
			]
		};
	}

	private renderBuckets(title: string, buckets: Record<string, string[]>, render: (id: string) => string): ComponentsV2Options {
		return {
			title,
			lines: Object.entries(buckets).map(([bucket, values]) => `**${bucket}**\n${values.length ? values.map(render).join(', ') : 'empty'}`)
		};
	}

	private auditSettingsMutation(
		interaction: Command.ChatInputCommandInteraction,
		group: string,
		subcommand: string,
		metadata: Record<string, unknown> = {}
	) {
		if (!isSettingsMutation(group, subcommand)) return;

		void this.container.services
			.core!.audit.record({
				guildId: interaction.guildId,
				actorId: interaction.user.id,
				action: `settings.${group}.${subcommand}`,
				targetType: 'guild_settings',
				targetId: interaction.guildId ?? undefined,
				metadata
			})
			.catch(() => undefined);
	}
}

function roleChoices() {
	return roleBucketKeys.map((key) => ({ name: key, value: key }));
}

function channelChoices() {
	return channelBucketKeys.map((key) => ({ name: key, value: key }));
}

function userChoices() {
	return userBucketKeys.map((key) => ({ name: key, value: key }));
}

function removeUndefined<T extends Record<string, unknown>>(input: T) {
	return Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined)) as Partial<T>;
}

function isSettingsMutation(group: string, subcommand: string) {
	return (
		(group === 'prefixes' && subcommand === 'set') ||
		(['roles', 'channels', 'users'].includes(group) && ['add', 'remove'].includes(subcommand)) ||
		(group === 'support' && subcommand === 'set') ||
		(group === 'slowmode' && subcommand === 'configure') ||
		(group === 'topics' && ['add', 'remove', 'import'].includes(subcommand)) ||
		(group === 'youtube' && ['enable', 'disable', 'force-update'].includes(subcommand))
	);
}

function parseTopicImportPayload(payload: string) {
	try {
		const parsed = JSON.parse(payload) as unknown;
		if (!Array.isArray(parsed) || !parsed.every((entry) => typeof entry === 'string')) return null;
		return parsed.map((entry) => entry.trim()).filter(Boolean);
	} catch {
		return null;
	}
}
