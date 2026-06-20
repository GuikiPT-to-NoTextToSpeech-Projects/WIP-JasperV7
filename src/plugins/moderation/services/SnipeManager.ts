import type { SapphireClient } from '@sapphire/framework';
import type { APIInteractionGuildMember, GuildMember, Message, PartialMessage } from 'discord.js';
import type { GuildPluginPermissionSettingsService } from '../../guild-config/services/GuildPluginPermissionSettingsService';
import type { GuildRoleSettingsService } from '../../guild-config/services/GuildRoleSettingsService';
import { moderationPermissionPolicies } from '../permissions';

export interface SnipedMessage {
	id: string;
	content: string;
	author: {
		id: string;
		username: string;
		discriminator: string;
		displayName: string;
		avatarURL: string | null;
	};
	channel: { id: string; name: string };
	guild: { id: string; name: string };
	attachments: Array<{ id: string; name: string; url: string; proxyURL: string; size: number }>;
	embeds: Array<{ title?: string; description?: string; url?: string }>;
	deletedAt: Date;
	createdAt: Date;
}

interface GuildSnipeState {
	messages: Map<string, SnipedMessage>;
}

const messageRetentionMs = 5 * 60_000;
const cleanupIntervalMs = 30_000;
const ignoreTtlMs = 60_000;

export class SnipeManager {
	private readonly guildStates = new Map<string, GuildSnipeState>();
	private readonly ignoredDeletionIds = new Set<string>();
	private readonly cleanupTimer = setInterval(() => this.cleanupOldMessages(), cleanupIntervalMs);

	public constructor(
		private readonly client: SapphireClient,
		private readonly services: { pluginPermissions: GuildPluginPermissionSettingsService; roles: GuildRoleSettingsService }
	) {}

	public stop() {
		clearInterval(this.cleanupTimer);
	}

	public async handleMessageDelete(message: Message | PartialMessage) {
		if (!message.guildId || !message.guild || !message.channelId) return;
		if (message.id && this.ignoredDeletionIds.delete(message.id)) return;

		const content = message.content?.trim() ?? '';
		if (content.startsWith('j!')) return;
		if (message.author?.bot) return;
		if (!message.content && !message.attachments?.size && !message.embeds?.length) return;

		if (!(await this.canCollectSnipe(message))) return;

		if (message.member) {
			const ignoredRoles = await this.services.roles.listBucket(message.guildId, 'ignoredSnipedRoles');
			if (this.memberHasRole(message.member, ignoredRoles)) return;
		}

		if (!message.author || !message.channel) return;
		this.getOrCreateGuildState(message.guildId).messages.set(message.channelId, this.buildSnipedMessage(message));
	}

	public getLastDeletedMessage(guildId: string, channelId: string) {
		const message = this.guildStates.get(guildId)?.messages.get(channelId);
		if (!message) return null;

		if (Date.now() - message.deletedAt.getTime() > messageRetentionMs) {
			this.guildStates.get(guildId)?.messages.delete(channelId);
			return null;
		}

		return message;
	}

	public ignoreMessageDeletion(messageId: string, ttl = ignoreTtlMs) {
		this.ignoredDeletionIds.add(messageId);
		setTimeout(() => this.ignoredDeletionIds.delete(messageId), ttl);
	}

	private buildSnipedMessage(message: Message | PartialMessage): SnipedMessage {
		return {
			id: message.id,
			content: message.content ?? '',
			author: {
				id: message.author!.id,
				username: message.author!.username,
				discriminator: message.author!.discriminator,
				displayName: (message as Message).member?.displayName ?? message.author!.displayName ?? message.author!.username,
				avatarURL: message.author!.displayAvatarURL()
			},
			channel: {
				id: message.channel!.id,
				name:
					'name' in message.channel! && typeof message.channel!.name === 'string' ? message.channel!.name : `Channel ${message.channel!.id}`
			},
			guild: { id: message.guild!.id, name: message.guild!.name },
			attachments:
				message.attachments?.map((attachment) => ({
					id: attachment.id,
					name: attachment.name ?? 'attachment',
					url: attachment.url,
					proxyURL: attachment.proxyURL,
					size: attachment.size
				})) ?? [],
			embeds:
				message.embeds?.map((embed) => ({
					title: embed.title ?? undefined,
					description: embed.description ?? undefined,
					url: embed.url ?? undefined
				})) ?? [],
			deletedAt: new Date(),
			createdAt: message.createdAt ?? new Date()
		};
	}

	private getOrCreateGuildState(guildId: string) {
		let state = this.guildStates.get(guildId);
		if (!state) {
			state = { messages: new Map() };
			this.guildStates.set(guildId, state);
		}

		return state;
	}

	private memberHasRole(member: GuildMember | APIInteractionGuildMember, roleIds: readonly string[]) {
		if ('roles' in member && Array.isArray(member.roles)) return member.roles.some((roleId) => roleIds.includes(roleId));
		return roleIds.some((roleId) => (member as GuildMember).roles.cache.has(roleId));
	}

	private async canCollectSnipe(message: Message | PartialMessage) {
		if (!message.guildId || !message.channelId) return false;

		const policy = await this.services.pluginPermissions.getEffectivePolicy(
			message.guildId,
			'moderation',
			'snipe',
			moderationPermissionPolicies.snipe
		);
		const configuredChannels = policy.channelIds ?? [];
		if (configuredChannels.length === 0) return true;

		const parentId = getParentChannelId(message.channel);
		return configuredChannels.includes(message.channelId) || (parentId ? configuredChannels.includes(parentId) : false);
	}

	private cleanupOldMessages() {
		const now = Date.now();
		let removed = 0;

		for (const [guildId, state] of this.guildStates.entries()) {
			for (const [channelId, message] of state.messages.entries()) {
				if (now - message.deletedAt.getTime() > messageRetentionMs) {
					state.messages.delete(channelId);
					removed += 1;
				}
			}

			if (state.messages.size === 0) this.guildStates.delete(guildId);
		}

		if (removed > 0) this.client.logger.debug(`[Snipe] Cleaned up ${removed} expired messages.`);
	}
}

function getParentChannelId(channel: unknown) {
	if (typeof channel !== 'object' || channel === null || !('parentId' in channel)) return null;
	const parentId = (channel as { parentId?: unknown }).parentId;
	return typeof parentId === 'string' ? parentId : null;
}
