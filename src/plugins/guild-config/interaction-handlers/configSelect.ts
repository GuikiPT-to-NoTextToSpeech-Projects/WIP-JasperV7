import { ApplyOptions } from '@sapphire/decorators';
import { InteractionHandler, InteractionHandlerTypes } from '@sapphire/framework';
import {
	PermissionFlagsBits,
	type ChannelSelectMenuInteraction,
	type RoleSelectMenuInteraction,
	type StringSelectMenuInteraction,
	type UserSelectMenuInteraction
} from 'discord.js';
import { componentsV2Edit, componentsV2Interaction } from '../../core/utils/componentsV2';
import { parseConfigCustomId, type ConfigCustomId } from '../components/configCustomIds';
import {
	renderChannelBucketPanelFromServices,
	renderChannelOverviewFromServices,
	renderConfigHomeFromServices,
	renderPluginPanelFromServices,
	renderRoleBucketPanelFromServices,
	renderRoleOverviewFromServices,
	renderUserBucketPanelFromServices,
	renderUserOverviewFromServices
} from '../components/configRenderers';
import { channelBucketKeys, type ChannelBucketKey } from '../services/GuildChannelSettingsService';
import { roleBucketKeys, type RoleBucketKey } from '../services/GuildRoleSettingsService';
import { userBucketKeys, type UserBucketKey } from '../services/GuildUserSettingsService';

type ConfigSelectInteraction = StringSelectMenuInteraction | RoleSelectMenuInteraction | ChannelSelectMenuInteraction | UserSelectMenuInteraction;

@ApplyOptions<InteractionHandler.Options>({
	interactionHandlerType: InteractionHandlerTypes.SelectMenu
})
export class UserInteractionHandler extends InteractionHandler {
	public override parse(interaction: ConfigSelectInteraction) {
		const parsed = parseConfigCustomId(interaction.customId);
		return parsed ? this.some(parsed) : this.none();
	}

	public override async run(interaction: ConfigSelectInteraction, parsed: ConfigCustomId) {
		if (interaction.user.id !== parsed.ownerId) {
			return interaction.reply(
				componentsV2Interaction({ title: 'Config', description: 'This config panel belongs to another user.', ephemeral: true })
			);
		}

		if (!interaction.guildId) {
			return interaction.reply(
				componentsV2Interaction({ title: 'Config', description: 'Guild configuration is only available in servers.', ephemeral: true })
			);
		}

		if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
			return interaction.reply(
				componentsV2Interaction({ title: 'Config', description: 'You need Manage Server to change guild configuration.', ephemeral: true })
			);
		}

		if (parsed.scope === 'section') return this.runSection(interaction, interaction.guildId);
		if (parsed.scope === 'plugins') return this.runPluginToggle(interaction, interaction.guildId);
		if (parsed.scope === 'channels') return this.runChannels(interaction, parsed, interaction.guildId);
		if (parsed.scope === 'roles') return this.runRoles(interaction, parsed, interaction.guildId);
		return this.runUsers(interaction, parsed, interaction.guildId);
	}

	private async runSection(interaction: ConfigSelectInteraction, guildId: string) {
		if (!interaction.isStringSelectMenu())
			return interaction.reply(componentsV2Interaction({ title: 'Config', description: 'Invalid config selection.', ephemeral: true }));

		const selected = interaction.values[0];
		const services = this.container.services.guildConfig!;

		if (selected === 'plugins') {
			return interaction.update(
				componentsV2Edit(await renderPluginPanelFromServices({ ownerId: interaction.user.id, guildId, config: services.config }))
			);
		}

		if (selected === 'channels') {
			return interaction.update(
				componentsV2Edit(await renderChannelOverviewFromServices({ ownerId: interaction.user.id, guildId, channels: services.channels }))
			);
		}

		if (selected === 'roles') {
			return interaction.update(
				componentsV2Edit(await renderRoleOverviewFromServices({ ownerId: interaction.user.id, guildId, roles: services.roles }))
			);
		}

		if (selected === 'users') {
			return interaction.update(
				componentsV2Edit(await renderUserOverviewFromServices({ ownerId: interaction.user.id, guildId, users: services.users }))
			);
		}

		return interaction.update(
			componentsV2Edit(
				await renderConfigHomeFromServices({
					ownerId: interaction.user.id,
					guildId,
					config: services.config,
					channels: services.channels,
					roles: services.roles,
					users: services.users
				})
			)
		);
	}

	private async runPluginToggle(interaction: ConfigSelectInteraction, guildId: string) {
		if (!interaction.isStringSelectMenu())
			return interaction.reply(componentsV2Interaction({ title: 'Config', description: 'Invalid plugin selection.', ephemeral: true }));

		const pluginId = interaction.values[0];
		if (!pluginId || pluginId === 'none')
			return interaction.reply(componentsV2Interaction({ title: 'Plugins', description: 'There is no plugin to toggle.', ephemeral: true }));

		const service = this.container.services.guildConfig!.config;

		try {
			const enabled = await service.isPluginEnabled(guildId, pluginId);
			await service.setPluginEnabled(guildId, pluginId, !enabled);
		} catch (error) {
			return interaction.reply(
				componentsV2Interaction({
					title: 'Plugins',
					description: error instanceof Error ? error.message : 'Unable to update plugin state.',
					ephemeral: true
				})
			);
		}

		return interaction.update(componentsV2Edit(await renderPluginPanelFromServices({ ownerId: interaction.user.id, guildId, config: service })));
	}

	private async runChannels(interaction: ConfigSelectInteraction, parsed: Extract<ConfigCustomId, { scope: 'channels' }>, guildId: string) {
		const service = this.container.services.guildConfig!.channels;

		if (parsed.action === 'bucket') {
			if (!interaction.isStringSelectMenu())
				return interaction.reply(
					componentsV2Interaction({ title: 'Channel Buckets', description: 'Invalid channel bucket selection.', ephemeral: true })
				);

			const bucket = interaction.values[0];
			if (!isChannelBucketKey(bucket)) {
				return interaction.reply(
					componentsV2Interaction({ title: 'Channel Buckets', description: 'Unknown channel bucket selected.', ephemeral: true })
				);
			}

			return interaction.update(
				componentsV2Edit(
					await renderChannelBucketPanelFromServices({
						ownerId: interaction.user.id,
						guildId,
						bucket,
						channels: service,
						guild: interaction.guild
					})
				)
			);
		}

		if (parsed.action === 'add') {
			if (!interaction.isChannelSelectMenu())
				return interaction.reply(
					componentsV2Interaction({ title: 'Channel Buckets', description: 'Invalid channel selection.', ephemeral: true })
				);

			for (const channelId of interaction.values) await service.addChannel(guildId, parsed.bucket, channelId);
		} else {
			if (!interaction.isStringSelectMenu())
				return interaction.reply(
					componentsV2Interaction({ title: 'Channel Buckets', description: 'Invalid channel selection.', ephemeral: true })
				);

			for (const channelId of interaction.values) await service.removeChannel(guildId, parsed.bucket, channelId);
		}

		return interaction.update(
			componentsV2Edit(
				await renderChannelBucketPanelFromServices({
					ownerId: interaction.user.id,
					guildId,
					bucket: parsed.bucket,
					channels: service,
					guild: interaction.guild
				})
			)
		);
	}

	private async runRoles(interaction: ConfigSelectInteraction, parsed: Extract<ConfigCustomId, { scope: 'roles' }>, guildId: string) {
		const service = this.container.services.guildConfig!.roles;

		if (parsed.action === 'bucket') {
			if (!interaction.isStringSelectMenu())
				return interaction.reply(
					componentsV2Interaction({ title: 'Role Buckets', description: 'Invalid role bucket selection.', ephemeral: true })
				);

			const bucket = interaction.values[0];
			if (!isRoleBucketKey(bucket)) {
				return interaction.reply(
					componentsV2Interaction({ title: 'Role Buckets', description: 'Unknown role bucket selected.', ephemeral: true })
				);
			}

			return interaction.update(
				componentsV2Edit(
					await renderRoleBucketPanelFromServices({
						ownerId: interaction.user.id,
						guildId,
						bucket,
						roles: service,
						guild: interaction.guild
					})
				)
			);
		}

		if (parsed.action === 'add') {
			if (!interaction.isRoleSelectMenu())
				return interaction.reply(componentsV2Interaction({ title: 'Role Buckets', description: 'Invalid role selection.', ephemeral: true }));

			for (const roleId of interaction.values) await service.addRole(guildId, parsed.bucket, roleId);
		} else {
			if (!interaction.isStringSelectMenu())
				return interaction.reply(componentsV2Interaction({ title: 'Role Buckets', description: 'Invalid role selection.', ephemeral: true }));

			for (const roleId of interaction.values) await service.removeRole(guildId, parsed.bucket, roleId);
		}

		return interaction.update(
			componentsV2Edit(
				await renderRoleBucketPanelFromServices({
					ownerId: interaction.user.id,
					guildId,
					bucket: parsed.bucket,
					roles: service,
					guild: interaction.guild
				})
			)
		);
	}

	private async runUsers(interaction: ConfigSelectInteraction, parsed: Extract<ConfigCustomId, { scope: 'users' }>, guildId: string) {
		const service = this.container.services.guildConfig!.users;

		if (parsed.action === 'bucket') {
			if (!interaction.isStringSelectMenu())
				return interaction.reply(
					componentsV2Interaction({ title: 'User Buckets', description: 'Invalid user bucket selection.', ephemeral: true })
				);

			const bucket = interaction.values[0];
			if (!isUserBucketKey(bucket)) {
				return interaction.reply(
					componentsV2Interaction({ title: 'User Buckets', description: 'Unknown user bucket selected.', ephemeral: true })
				);
			}

			return interaction.update(
				componentsV2Edit(
					await renderUserBucketPanelFromServices({
						ownerId: interaction.user.id,
						guildId,
						bucket,
						users: service,
						guild: interaction.guild
					})
				)
			);
		}

		if (parsed.action === 'add') {
			if (!interaction.isUserSelectMenu())
				return interaction.reply(componentsV2Interaction({ title: 'User Buckets', description: 'Invalid user selection.', ephemeral: true }));

			for (const userId of interaction.values) await service.addUser(guildId, parsed.bucket, userId);
		} else {
			if (!interaction.isStringSelectMenu())
				return interaction.reply(componentsV2Interaction({ title: 'User Buckets', description: 'Invalid user selection.', ephemeral: true }));

			for (const userId of interaction.values) await service.removeUser(guildId, parsed.bucket, userId);
		}

		return interaction.update(
			componentsV2Edit(
				await renderUserBucketPanelFromServices({
					ownerId: interaction.user.id,
					guildId,
					bucket: parsed.bucket,
					users: service,
					guild: interaction.guild
				})
			)
		);
	}
}

function isChannelBucketKey(value: string | undefined): value is ChannelBucketKey {
	return typeof value === 'string' && channelBucketKeys.includes(value as ChannelBucketKey);
}

function isRoleBucketKey(value: string | undefined): value is RoleBucketKey {
	return typeof value === 'string' && roleBucketKeys.includes(value as RoleBucketKey);
}

function isUserBucketKey(value: string | undefined): value is UserBucketKey {
	return typeof value === 'string' && userBucketKeys.includes(value as UserBucketKey);
}
