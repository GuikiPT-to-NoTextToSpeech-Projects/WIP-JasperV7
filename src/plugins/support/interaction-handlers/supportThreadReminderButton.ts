import { ApplyOptions } from '@sapphire/decorators';
import { InteractionHandler, InteractionHandlerTypes } from '@sapphire/framework';
import { PermissionFlagsBits, type APIInteractionGuildMember, type ButtonInteraction, type GuildMember } from 'discord.js';
import { componentsV2Interaction } from '../../core/utils/componentsV2';
import { supportPermissionPolicies } from '../permissions';

export const supportReminderButtonCustomId = 'support-thread-reminder-dismiss';

@ApplyOptions<InteractionHandler.Options>({ interactionHandlerType: InteractionHandlerTypes.Button })
export class SupportThreadReminderButtonHandler extends InteractionHandler {
	public override parse(interaction: ButtonInteraction) {
		return interaction.customId === supportReminderButtonCustomId ? this.some() : this.none();
	}

	public override async run(interaction: ButtonInteraction) {
		if (!interaction.channel?.isThread())
			return interaction.reply(
				componentsV2Interaction({
					title: 'Support Reminder',
					description: 'This reminder is not attached to a thread.',
					ephemeral: true,
					variant: 'warning'
				})
			);

		const allowed = await this.canDismissReminder(interaction);
		if (!allowed) {
			return interaction.reply(
				componentsV2Interaction({
					title: 'Support Reminder',
					description: 'Only the thread owner or support staff can dismiss this reminder.',
					ephemeral: true,
					variant: 'danger'
				})
			);
		}

		await this.container.services.support?.threads.clearReminder(interaction.channel.id);
		await interaction.message.delete().catch(() => undefined);
		return interaction.reply(
			componentsV2Interaction({
				title: 'Support Reminder',
				description: 'Reminder state cleared for this support thread.',
				ephemeral: true,
				variant: 'success'
			})
		);
	}

	private async canDismissReminder(interaction: ButtonInteraction) {
		if (!interaction.guildId || !interaction.channel?.isThread()) return false;

		const record = await this.container.services.support?.threads.getThread(interaction.channel.id);
		if (record?.authorId === interaction.user.id) return true;
		if (interaction.memberPermissions?.has(PermissionFlagsBits.ManageThreads)) return true;

		const policy = await this.container.services.guildConfig!.pluginPermissions.getEffectivePolicy(
			interaction.guildId,
			'support',
			'thread-actions',
			supportPermissionPolicies.threadActions
		);
		const result = await this.container.services.guildConfig?.accessPolicy.canUseFeature({
			guildId: interaction.guildId,
			userId: interaction.user.id,
			memberRoleIds: getMemberRoleIds(interaction.member),
			channelId: interaction.channelId,
			parentChannelId: interaction.channel.parentId,
			hasManageGuild: interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) ?? false,
			policy
		});

		return result?.allowed ?? false;
	}
}

function getMemberRoleIds(member: GuildMember | APIInteractionGuildMember | null) {
	if (!member) return [];
	if ('roles' in member && Array.isArray(member.roles)) return member.roles;
	return [...(member as GuildMember).roles.cache.keys()];
}
