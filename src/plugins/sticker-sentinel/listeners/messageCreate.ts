import { ApplyOptions } from '@sapphire/decorators';
import { Events, Listener } from '@sapphire/framework';
import { PermissionFlagsBits, RESTJSONErrorCodes, StickerType, type Client, type GuildMember, type Message, type Sticker } from 'discord.js';
import { componentsV2Send } from '../../core/utils/componentsV2';
import type { GuildStickerSentinelSettings } from '../database/schema';

interface StickerFetchFailure {
	id: string;
	message: string;
	code: unknown;
}

interface StickerDetails {
	id: string;
	name: string;
	type: StickerType | null;
	guildId: string | null;
	thumbnailUrl: string;
}

interface PermissionCheckResult {
	allowed: boolean;
	checked: boolean;
}

interface SnapshotLike {
	stickers?: unknown;
}

@ApplyOptions<Listener.Options>({ name: 'stickerSentinelMessageCreate', event: Events.MessageCreate })
export class StickerSentinelMessageCreateListener extends Listener<typeof Events.MessageCreate> {
	public override async run(message: Message) {
		if (!message.guildId || message.author.bot) return;

		const enabled = await this.container.services.guildConfig?.config.isPluginEnabled(message.guildId, 'sticker-sentinel');
		if (!enabled) return;

		const snapshot = getMessageSnapshot(message);
		if (!snapshot) return;

		const stickerIds = extractSnapshotStickerIds(snapshot);
		if (stickerIds.length === 0) return;

		const settings = await this.container.services.stickerSentinel!.settings.getOrCreateSettings(message.guildId);

		try {
			await this.processStickerMessage(message, stickerIds, settings);
		} catch (error) {
			this.container.logger.error('Sticker Sentinel failed to process a forwarded sticker message:', error);
		}
	}

	private async processStickerMessage(message: Message, stickerIds: string[], settings: GuildStickerSentinelSettings) {
		const { resolved, failed } = await fetchStickerDetails({ client: message.client, message, stickerIds });
		const hasOtherGuildSticker = resolved.some(
			(sticker) => sticker.type === StickerType.Guild && sticker.guildId !== null && sticker.guildId !== message.guildId
		);
		const hasUnknownSticker = failed.some((entry) => entry.code === RESTJSONErrorCodes.UnknownSticker);
		const originUnknown = resolved.length === 0 && failed.length > 0;

		if (!hasOtherGuildSticker && !hasUnknownSticker && !originUnknown) return;

		const permissionCheck = await resolveExternalStickerPermission(message);
		if (permissionCheck.allowed) return;

		const reason = buildReasonMessage({ hasOtherGuildSticker, hasUnknownSticker, originUnknown });
		let deleteSuccess = false;

		if (settings.deleteMessages && message.deletable) {
			await message.delete().then(
				() => {
					deleteSuccess = true;
				},
				(error) => this.container.logger.warn(`Sticker Sentinel could not delete message ${message.id}:`, error)
			);
		}

		await this.logStickerRemoval({ message, stickerIds, reason, resolved, failed, permissionCheck, deleteSuccess, settings });
	}

	private async logStickerRemoval(options: {
		message: Message;
		stickerIds: string[];
		reason: string;
		resolved: StickerDetails[];
		failed: StickerFetchFailure[];
		permissionCheck: PermissionCheckResult;
		deleteSuccess: boolean;
		settings: GuildStickerSentinelSettings;
	}) {
		const { settings } = options;
		if (!settings.logChannelId) return;

		const channel = await options.message.client.channels.fetch(settings.logChannelId).catch((error) => {
			this.container.logger.warn(`Sticker Sentinel could not fetch log channel ${settings.logChannelId}:`, error);
			return null;
		});
		if (!channel?.isTextBased() || !('send' in channel)) return;

		if (channel.isThread() && channel.joinable && !channel.joined) {
			await channel.join().catch(() => undefined);
		}

		const alertIds = parseAlertMentionIds(settings.alertMention);
		const messageUrl = `https://discord.com/channels/${options.message.guildId}/${options.message.channelId}/${options.message.id}`;
		const stickerLines = options.resolved.length
			? options.resolved.map(
					(sticker) =>
						`- ${sticker.name} (${sticker.id}) - ${describeStickerType(sticker.type)}${sticker.guildId ? ` from ${sticker.guildId}` : ''}`
				)
			: options.stickerIds.map((stickerId) => `- ${stickerId} - metadata unavailable`);
		const failedLines = options.failed.map((entry) => `- ${entry.id}: ${entry.message}`);

		await channel.send(
			componentsV2Send({
				variant: 'danger',
				title: 'Sticker Bypass Detected',
				description: settings.alertMention ? `${settings.alertMention}\n${options.reason}` : options.reason,
				lines: [
					`Action: ${options.deleteSuccess ? 'message deleted' : settings.deleteMessages ? 'delete failed' : 'delete disabled'}`,
					`User: <@${options.message.author.id}> (${options.message.author.id})`,
					`Channel: <#${options.message.channelId}>`,
					`Message: [jump to message](${messageUrl})`,
					`Permission: ${options.permissionCheck.checked ? 'checked' : 'not checked'} / ${options.permissionCheck.allowed ? 'allowed' : 'not allowed'}`,
					`Sticker IDs: ${options.stickerIds.join(', ')}`,
					stickerLines.join('\n'),
					...(failedLines.length ? [`Fetch failures:\n${failedLines.join('\n')}`] : [])
				],
				allowedUserIds: alertIds.users,
				allowedRoleIds: alertIds.roles
			})
		);
	}
}

function getMessageSnapshot(message: Message): SnapshotLike | null {
	const messageWithSnapshots = message as Message & { messageSnapshots?: { first?: () => SnapshotLike | undefined } };
	return messageWithSnapshots.messageSnapshots?.first?.() ?? null;
}

function extractSnapshotStickerIds(snapshot: SnapshotLike) {
	const stickers = snapshot.stickers;
	if (!stickers) return [];

	if (Array.isArray(stickers)) return [...new Set(stickers.map((sticker) => getStickerId(sticker)).filter(isDefined))];
	if (typeof stickers === 'object' && stickers !== null && 'values' in stickers && typeof stickers.values === 'function') {
		return [...new Set([...stickers.values()].map((sticker) => getStickerId(sticker)).filter(isDefined))];
	}

	return [];
}

function getStickerId(value: unknown) {
	if (typeof value === 'string') return value;
	if (typeof value === 'object' && value !== null && 'id' in value && typeof value.id === 'string') return value.id;
	return null;
}

async function fetchStickerDetails(options: { client: Client; message: Message; stickerIds: string[] }) {
	const resolved: StickerDetails[] = [];
	const failed: StickerFetchFailure[] = [];

	await Promise.all(
		options.stickerIds.map(async (stickerId) => {
			try {
				const clientWithStickerCache = options.client as Client & { stickers?: { resolve(stickerId: string): Sticker | null } };
				const cachedSticker =
					options.message.stickers.get(stickerId) ??
					options.message.guild?.stickers.resolve(stickerId) ??
					clientWithStickerCache.stickers?.resolve(stickerId);
				const sticker = cachedSticker ?? (await options.client.fetchSticker(stickerId));
				resolved.push(formatStickerDetails(sticker));
			} catch (error) {
				failed.push({
					id: stickerId,
					message: error instanceof Error ? error.message : 'Unknown error',
					code: typeof error === 'object' && error !== null && 'code' in error ? error.code : 'UNKNOWN_ERROR'
				});
			}
		})
	);

	return { resolved, failed };
}

function formatStickerDetails(sticker: Sticker): StickerDetails {
	const thumbnailUrl = sticker.url || `https://media.discordapp.net/stickers/${sticker.id}.png?size=256`;

	return {
		id: sticker.id,
		name: sticker.name ?? 'Unknown',
		type: sticker.type ?? null,
		guildId: sticker.guildId ?? null,
		thumbnailUrl
	};
}

async function resolveExternalStickerPermission(message: Message): Promise<PermissionCheckResult> {
	if (!message.guild || !message.author) return { allowed: false, checked: false };

	try {
		const member: GuildMember = message.member ?? (await message.guild.members.fetch(message.author.id));
		return { allowed: member.permissions.has(PermissionFlagsBits.UseExternalStickers, true), checked: true };
	} catch {
		return { allowed: false, checked: false };
	}
}

function buildReasonMessage(input: { hasOtherGuildSticker: boolean; hasUnknownSticker: boolean; originUnknown: boolean }) {
	const reasons = [];
	if (input.hasOtherGuildSticker) reasons.push('External server sticker');
	if (input.hasUnknownSticker) reasons.push('Unknown or deleted sticker');
	if (input.originUnknown) reasons.push('Unverified sticker origin');
	return reasons.length ? reasons.join(' / ') : 'Sticker policy violation';
}

function describeStickerType(type: StickerType | null) {
	if (type === StickerType.Guild) return 'guild sticker';
	if (type === StickerType.Standard) return 'standard sticker';
	return `unknown type ${type ?? 'null'}`;
}

function parseAlertMentionIds(value: string | null) {
	const users = value ? [...value.matchAll(/<@!?(\d+)>/g)].map((match) => match[1]) : [];
	const roles = value ? [...value.matchAll(/<@&(\d+)>/g)].map((match) => match[1]) : [];
	return { users, roles };
}

function isDefined<T>(value: T | null | undefined): value is T {
	return value !== null && value !== undefined;
}
