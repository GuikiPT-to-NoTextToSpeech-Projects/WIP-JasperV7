import { ApplyOptions } from '@sapphire/decorators';
import { Events, Listener } from '@sapphire/framework';
import type { GuildMember, Message } from 'discord.js';
import { moderationPermissionPolicies } from '../permissions';

const wobinBotId = '1223012641543426088';
const lawrenBotId = '1306785011256659968';

@ApplyOptions<Listener.Options>({ name: 'moderationMessageCreate', event: Events.MessageCreate })
export class MessageCreateModerationListener extends Listener<typeof Events.MessageCreate> {
	public override async run(message: Message) {
		if (message.author.bot) return this.handleLegacyBotMessages(message);
		await this.container.services.moderation?.slowmodeManager.handleMessage(message);
	}

	private async handleLegacyBotMessages(message: Message) {
		if (message.author.id === wobinBotId && (message.content.includes('No Category:') || message.content.includes('No command called'))) {
			await message.delete().catch(() => undefined);
			return;
		}

		if (message.author.id !== lawrenBotId || message.embeds[0]?.title !== 'Command Information' || !message.reference?.messageId) return;
		const referenced = await message.channel.messages.fetch(message.reference.messageId).catch(() => null);
		if (!referenced?.guildId) return;
		const hasStaff = await this.hasStaffAccess(referenced.guildId, referenced.member);
		if (!hasStaff) await message.delete().catch(() => undefined);
	}

	private async hasStaffAccess(guildId: string, member: GuildMember | null) {
		if (!member) return false;
		const policy = await this.container.services.guildConfig!.pluginPermissions.getEffectivePolicy(
			guildId,
			'moderation',
			'legacy-bot-cleanup',
			moderationPermissionPolicies.legacyBotCleanup
		);
		const result = await this.container.services.guildConfig!.accessPolicy.canUseFeature({
			guildId,
			userId: member.id,
			memberRoleIds: member.roles.cache.keys(),
			policy
		});
		return result.allowed;
	}
}
