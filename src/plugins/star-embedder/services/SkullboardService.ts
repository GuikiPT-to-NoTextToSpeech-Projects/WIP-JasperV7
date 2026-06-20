import { and, eq, or } from 'drizzle-orm';
import { type Client, type Guild, type Message } from 'discord.js';
import type { JasperDatabase } from '../../../lib/database';
import { guilds } from '../../guild-config/database/schema';
import {
	guildStarEmbedderSettings,
	starEmbedderBlacklistEntries,
	starEmbedderMessages,
	type GuildStarEmbedderSettings,
	type StarEmbedderBlacklistEntry
} from '../database/schema';
import { buildRenderPayload, type RenderPayload } from '../lib/renderPayload';

export const starEmbedderSettingKeys = ['skullboardChannelId', 'skullThreshold', 'skullEmoji'] as const;
export type StarEmbedderSettingKey = (typeof starEmbedderSettingKeys)[number];

export interface SkullboardPostOptions {
	message: Message;
	guild: Guild;
	settings: GuildStarEmbedderSettings;
	reactionCount: number;
	skipDb?: boolean;
}

export interface SkullboardUpdateResult {
	status: 'updated' | 'not_found' | 'skullboard_deleted';
	skullboardMessageId?: string;
}

export class SkullboardService {
	public constructor(
		private readonly client: Client,
		private readonly database: JasperDatabase
	) {}

	public async getSettings(guildId: string) {
		const rows = await this.database.select().from(guildStarEmbedderSettings).where(eq(guildStarEmbedderSettings.guildId, guildId)).limit(1);
		return rows[0] ?? null;
	}

	public async getOrCreateSettings(guildId: string) {
		const existing = await this.getSettings(guildId);
		if (existing) return existing;

		await this.database.insert(guilds).values({ id: guildId }).onConflictDoNothing();
		const created = await this.database.insert(guildStarEmbedderSettings).values({ guildId }).onConflictDoNothing().returning();
		return created[0] ?? (await this.getSettings(guildId))!;
	}

	public async updateSettings(guildId: string, updates: Partial<Pick<GuildStarEmbedderSettings, StarEmbedderSettingKey>>) {
		await this.getOrCreateSettings(guildId);
		const rows = await this.database
			.update(guildStarEmbedderSettings)
			.set({ ...updates, updatedAt: new Date() })
			.where(eq(guildStarEmbedderSettings.guildId, guildId))
			.returning();

		return rows[0];
	}

	public async listBlacklist(guildId: string) {
		return this.database.select().from(starEmbedderBlacklistEntries).where(eq(starEmbedderBlacklistEntries.guildId, guildId));
	}

	public async addBlacklistEntry(guildId: string, entryId: string, type: StarEmbedderBlacklistEntry['type']) {
		await this.database.insert(guilds).values({ id: guildId }).onConflictDoNothing();
		const rows = await this.database.insert(starEmbedderBlacklistEntries).values({ guildId, entryId, type }).onConflictDoNothing().returning();
		return rows[0] ?? null;
	}

	public async removeBlacklistEntry(guildId: string, entryId: string) {
		const rows = await this.database
			.delete(starEmbedderBlacklistEntries)
			.where(and(eq(starEmbedderBlacklistEntries.guildId, guildId), eq(starEmbedderBlacklistEntries.entryId, entryId)))
			.returning();
		return rows[0] ?? null;
	}

	public async isMessageBlacklisted(message: Message) {
		if (!message.guildId) return false;
		const entries = await this.listBlacklist(message.guildId);
		const ids = new Set(entries.map((entry) => entry.entryId));
		const parentId = 'parentId' in message.channel && typeof message.channel.parentId === 'string' ? message.channel.parentId : null;
		return ids.has(message.channelId) || (parentId !== null && ids.has(parentId));
	}

	public async findPostedMessage(guildId: string, messageId: string) {
		const rows = await this.database
			.select()
			.from(starEmbedderMessages)
			.where(
				and(
					eq(starEmbedderMessages.guildId, guildId),
					or(eq(starEmbedderMessages.originalMessageId, messageId), eq(starEmbedderMessages.skullboardMessageId, messageId))
				)
			)
			.limit(1);
		return rows[0] ?? null;
	}

	public async executeSkullboardPost(options: SkullboardPostOptions) {
		const { message, guild, settings, reactionCount, skipDb = false } = options;
		if (!settings.skullboardChannelId) throw new Error('Skullboard channel is not configured.');

		const skullboardChannel =
			guild.channels.cache.get(settings.skullboardChannelId) ?? (await guild.channels.fetch(settings.skullboardChannelId).catch(() => null));
		if (!skullboardChannel?.isTextBased() || !('send' in skullboardChannel)) {
			throw new Error(`Skullboard channel ${settings.skullboardChannelId} is inaccessible.`);
		}

		const payload = await buildRenderPayload({ client: this.client, message, guild, skullEmoji: settings.skullEmoji, reactionCount });
		const pngBuffer = await this.requestRenderPng(payload);
		const author = message.author;
		const member = message.member ?? (await guild.members.fetch(author.id).catch(() => null));
		const skullboardMessage = await skullboardChannel.send({
			...(pngBuffer ? { files: [{ attachment: pngBuffer, name: 'skullboard.png' }] } : {}),
			embeds: [
				{
					author: {
						name: member?.displayName ?? author.displayName,
						icon_url: member?.displayAvatarURL({ size: 64 }) ?? author.displayAvatarURL({ size: 64 })
					},
					color: 0xffd166,
					...(pngBuffer ? { image: { url: 'attachment://skullboard.png' } } : {}),
					fields: [
						{ name: 'Author', value: `<@${author.id}>`, inline: true },
						{ name: 'Channel', value: `<#${message.channelId}>`, inline: true },
						{ name: 'Message', value: `[Jump](${message.url})`, inline: true }
					],
					timestamp: message.createdAt.toISOString()
				}
			]
		});

		await skullboardMessage.react(settings.skullEmoji).catch(() => undefined);

		if (!skipDb) {
			await this.database
				.insert(starEmbedderMessages)
				.values({
					guildId: guild.id,
					originalMessageId: message.id,
					originalChannelId: message.channelId,
					skullboardMessageId: skullboardMessage.id,
					reactionCount
				})
				.onConflictDoNothing();
		}

		return skullboardMessage.id;
	}

	public async updateSkullboardPost(options: {
		messageId: string;
		guild: Guild;
		settings: GuildStarEmbedderSettings;
	}): Promise<SkullboardUpdateResult> {
		const { messageId, guild, settings } = options;
		if (!settings.skullboardChannelId) return { status: 'not_found' };

		const record = await this.findPostedMessage(guild.id, messageId);
		if (!record?.skullboardMessageId) return { status: 'not_found' };

		const sourceChannel =
			guild.channels.cache.get(record.originalChannelId) ?? (await guild.channels.fetch(record.originalChannelId).catch(() => null));
		if (!sourceChannel?.isTextBased() || !('messages' in sourceChannel)) return { status: 'not_found' };

		const sourceMessage = await sourceChannel.messages.fetch({ message: record.originalMessageId, force: true }).catch(() => null);
		if (!sourceMessage) return { status: 'not_found' };

		const skullboardChannel =
			guild.channels.cache.get(settings.skullboardChannelId) ?? (await guild.channels.fetch(settings.skullboardChannelId).catch(() => null));
		if (!skullboardChannel?.isTextBased() || !('messages' in skullboardChannel)) return { status: 'not_found' };

		const skullboardMessage = await skullboardChannel.messages.fetch(record.skullboardMessageId).catch(() => null);
		if (!skullboardMessage) return { status: 'skullboard_deleted', skullboardMessageId: record.skullboardMessageId };

		const reactionCount =
			sourceMessage.reactions.cache.find((reaction) => reaction.emoji.name === settings.skullEmoji)?.count ?? record.reactionCount;
		const payload = await buildRenderPayload({
			client: this.client,
			message: sourceMessage,
			guild,
			skullEmoji: settings.skullEmoji,
			reactionCount
		});
		const pngBuffer = await this.requestRenderPng(payload);
		await skullboardMessage.edit({
			...(pngBuffer ? { files: [{ attachment: pngBuffer, name: 'skullboard.png' }] } : {}),
			embeds: skullboardMessage.embeds.map((embed) => ({
				...embed.toJSON(),
				...(pngBuffer ? { image: { url: 'attachment://skullboard.png' } } : {})
			}))
		});

		await this.database.update(starEmbedderMessages).set({ reactionCount, updatedAt: new Date() }).where(eq(starEmbedderMessages.id, record.id));

		return { status: 'updated', skullboardMessageId: record.skullboardMessageId };
	}

	private async requestRenderPng(payload: RenderPayload) {
		const endpoint = getRenderEndpoint();
		if (!endpoint) return null;

		const controller = new AbortController();
		const timeout = setTimeout(() => controller.abort(), 45_000);
		try {
			const headers = new Headers({ 'content-type': 'application/json' });
			const token = process.env.STAR_EMBEDDER_RENDER_TOKEN ?? process.env.JASPER_DASHBOARD_API_TOKEN ?? process.env.DASHBOARD_API_TOKEN;
			if (token) headers.set('authorization', `Bearer ${token}`);

			const response = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify(payload), signal: controller.signal });
			if (!response.ok) return null;
			return Buffer.from(await response.arrayBuffer());
		} catch {
			return null;
		} finally {
			clearTimeout(timeout);
		}
	}
}

function getRenderEndpoint() {
	const baseUrl =
		process.env.STAR_EMBEDDER_RENDER_BASE_URL ??
		process.env.DASHBOARD_PUBLIC_URL ??
		process.env.NEXT_PUBLIC_DASHBOARD_URL ??
		'http://localhost:3000';
	try {
		const url = new URL(baseUrl);
		url.pathname = '/api/star-embedder/render';
		url.search = '';
		url.hash = '';
		return url.toString();
	} catch {
		return null;
	}
}
