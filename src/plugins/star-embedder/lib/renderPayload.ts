import { type Attachment, type Client, type Guild, type Message, StickerFormatType } from 'discord.js';

export interface RenderAttachment {
	id: string;
	url: string;
	name: string;
	contentType: string;
	width?: number;
	height?: number;
	size?: number;
}

export interface RenderEmbedField {
	name: string;
	value: string;
	inline?: boolean;
}

export interface RenderEmbed {
	id: string;
	title?: string;
	description?: string;
	color?: number;
	url?: string;
	author?: { name: string; url?: string; iconURL?: string };
	thumbnail?: string;
	image?: string;
	video?: string;
	footer?: { text: string; iconURL?: string };
	timestamp?: string;
	fields?: RenderEmbedField[];
	provider?: string;
}

export interface RenderReaction {
	name: string;
	emojiUrl?: string;
	count: number;
	isCustom: boolean;
}

export interface RenderReply {
	authorName: string;
	avatarUrl: string;
	roleColor?: string;
	content: string;
	attachment: boolean;
	edited: boolean;
}

export interface RenderAuthorInfo {
	id: string;
	username: string;
	displayName: string;
	avatarUrl: string;
	bot: boolean;
	roleColor?: string;
	roleIconUrl?: string;
	roleName?: string;
	clanIconUrl?: string;
	clanTag?: string;
}

export interface RenderSticker {
	id: string;
	name: string;
	url: string;
}

export interface RenderPayload {
	message: {
		id: string;
		author: RenderAuthorInfo;
		content: string;
		attachments: RenderAttachment[];
		embeds: RenderEmbed[];
		reactions: RenderReaction[];
		reply?: RenderReply;
		stickers?: RenderSticker[];
		createdAt: string;
		editedAt?: string;
	};
	guild: { name: string };
	channel: { name: string };
	skullboard: {
		reactionCount: number;
		reactionEmoji: string;
		messageUrl: string;
	};
	resolved: {
		users: Record<string, string>;
		roles: Record<string, { name: string; color: string }>;
		channels: Record<string, string>;
	};
}

const autoEmbedTypes = new Set(['image', 'gifv', 'video']);

export async function buildRenderPayload(options: {
	client: Client;
	message: Message;
	guild: Guild;
	skullEmoji: string;
	reactionCount: number;
}): Promise<RenderPayload> {
	const { client, message, guild, skullEmoji, reactionCount } = options;
	const content = message.content ?? '';
	const embedText = message.embeds.map((embed) => [embed.description ?? '', ...embed.fields.map((field) => field.value)].join(' ')).join(' ');
	const { userIds, roleIds, channelIds } = extractMentionIds(`${content} ${embedText}`);
	const resolvedUsers: Record<string, string> = {};
	const resolvedRoles: Record<string, { name: string; color: string }> = {};
	const resolvedChannels: Record<string, string> = {};

	if (userIds.length > 0) {
		const members = await guild.members.fetch({ user: userIds }).catch(() => null);
		if (members) for (const [id, member] of members) resolvedUsers[id] = member.displayName;
	}

	for (const roleId of roleIds) {
		const role = guild.roles.cache.get(roleId);
		if (role) resolvedRoles[roleId] = { name: role.name, color: role.hexColor };
	}

	for (const channelId of channelIds) {
		const channel = guild.channels.cache.get(channelId);
		if (channel && 'name' in channel && channel.name) resolvedChannels[channelId] = channel.name;
	}

	const sourceChannel = guild.channels.cache.get(message.channelId);
	const channelName = sourceChannel && 'name' in sourceChannel && sourceChannel.name ? sourceChannel.name : 'unknown';
	const author = message.author;
	const member = message.member ?? (await guild.members.fetch(author.id).catch(() => null));
	const roleColor = member?.displayHexColor !== '#000000' ? member?.displayHexColor : undefined;
	const iconRole = member?.roles.cache
		.filter((role) => role.icon !== null)
		.sort((left, right) => right.position - left.position)
		.first();
	const authorWithPrimaryGuild = author as typeof author & {
		primaryGuild?: { identityEnabled?: boolean; tag?: string; badge?: string | null } | null;
		guildTagBadgeURL?: (options: { size: number; extension: 'png' }) => string | null;
	};
	const primaryGuild = authorWithPrimaryGuild.primaryGuild;

	const reactions: RenderReaction[] = message.reactions.cache.map((reaction) => ({
		name: reaction.emoji.name ?? '?',
		emojiUrl: reaction.emoji.id
			? `https://cdn.discordapp.com/emojis/${reaction.emoji.id}.${reaction.emoji.animated ? 'gif' : 'webp'}?size=64`
			: undefined,
		count: reaction.count,
		isCustom: Boolean(reaction.emoji.id)
	}));

	const reply = await buildReplyPayload(message, guild);
	const { regularAttachments, autoEmbedAttachments, richEmbeds, autoEmbedCanonicalUrls } = await buildAttachmentPayloads(message);
	const refreshedUrls = await refreshDiscordUrls(client, [
		...regularAttachments.map((attachment) => attachment.url),
		...autoEmbedAttachments.map((attachment) => attachment.url)
	]);
	for (const attachment of [...regularAttachments, ...autoEmbedAttachments]) attachment.url = refreshedUrls.get(attachment.url) ?? attachment.url;

	const trimmedContent = content.trim();
	const strippedContent =
		autoEmbedCanonicalUrls.size > 0 && /^https?:\/\/\S+$/.test(trimmedContent) && autoEmbedCanonicalUrls.has(trimmedContent.split('?')[0])
			? ''
			: content;

	return {
		message: {
			id: message.id,
			author: {
				id: author.id,
				username: author.username,
				displayName: member?.displayName ?? author.displayName,
				avatarUrl: member?.displayAvatarURL({ size: 128 }) ?? author.displayAvatarURL({ size: 128 }),
				bot: author.bot,
				roleColor,
				roleIconUrl: iconRole?.iconURL({ size: 128, extension: 'png' }) ?? undefined,
				roleName: iconRole?.name ?? undefined,
				clanIconUrl:
					primaryGuild?.identityEnabled && primaryGuild.badge
						? (authorWithPrimaryGuild.guildTagBadgeURL?.({ size: 32, extension: 'png' }) ?? undefined)
						: undefined,
				clanTag: primaryGuild?.identityEnabled && primaryGuild.tag ? primaryGuild.tag : undefined
			},
			content: strippedContent,
			attachments: [...regularAttachments, ...autoEmbedAttachments],
			embeds: richEmbeds.map((embed, index) => ({
				id: `${message.id}-embed-${index}`,
				title: embed.title ?? undefined,
				description: embed.description ?? undefined,
				color: embed.color ?? undefined,
				url: embed.url ?? undefined,
				author: embed.author
					? { name: embed.author.name, url: embed.author.url ?? undefined, iconURL: embed.author.iconURL ?? undefined }
					: undefined,
				thumbnail: embed.thumbnail?.url ?? undefined,
				image: embed.image?.url ?? undefined,
				video: embed.video?.url ?? undefined,
				footer: embed.footer ? { text: embed.footer.text, iconURL: embed.footer.iconURL ?? undefined } : undefined,
				timestamp: embed.timestamp ?? undefined,
				fields: embed.fields.map((field) => ({ name: field.name, value: field.value, inline: field.inline })),
				provider: embed.provider?.name ?? undefined
			})),
			reactions,
			reply,
			stickers: [...message.stickers.values()]
				.filter((sticker) => sticker.format !== StickerFormatType.Lottie)
				.map((sticker) => ({
					id: sticker.id,
					name: sticker.name,
					url: `https://cdn.discordapp.com/stickers/${sticker.id}.${sticker.format === StickerFormatType.GIF ? 'gif' : 'png'}`
				})),
			createdAt: message.createdAt.toISOString(),
			editedAt: message.editedAt?.toISOString()
		},
		guild: { name: guild.name },
		channel: { name: channelName },
		skullboard: { reactionCount, reactionEmoji: skullEmoji, messageUrl: message.url },
		resolved: { users: resolvedUsers, roles: resolvedRoles, channels: resolvedChannels }
	};
}

function extractMentionIds(content: string) {
	const userIds = [...content.matchAll(/<@!?(\d+)>/g)].map((match) => match[1]);
	const roleIds = [...content.matchAll(/<@&(\d+)>/g)].map((match) => match[1]);
	const channelIds = [...content.matchAll(/<#(\d+)>/g)].map((match) => match[1]);
	return { userIds: [...new Set(userIds)], roleIds: [...new Set(roleIds)], channelIds: [...new Set(channelIds)] };
}

function attachmentToRender(attachment: Attachment): RenderAttachment {
	return {
		id: attachment.id,
		url: attachment.url,
		name: attachment.name,
		contentType: attachment.contentType ?? 'application/octet-stream',
		width: attachment.width ?? undefined,
		height: attachment.height ?? undefined,
		size: attachment.size
	};
}

async function buildReplyPayload(message: Message, guild: Guild): Promise<RenderReply | undefined> {
	const refId = message.reference?.messageId;
	if (!refId) return undefined;

	const refMsg = await message.channel.messages.fetch(refId).catch(() => null);
	if (!refMsg) return undefined;

	const refMember = refMsg.member ?? (await guild.members.fetch(refMsg.author.id).catch(() => null));
	const refRoleColor = refMember?.displayHexColor !== '#000000' ? refMember?.displayHexColor : undefined;

	return {
		authorName: refMember?.displayName ?? refMsg.author.displayName,
		avatarUrl: refMember?.displayAvatarURL({ size: 64 }) ?? refMsg.author.displayAvatarURL({ size: 64 }),
		roleColor: refRoleColor,
		content: refMsg.content ?? '',
		attachment: refMsg.attachments.size > 0 || refMsg.embeds.some((embed) => autoEmbedTypes.has((embed.data as { type?: string }).type ?? '')),
		edited: refMsg.editedAt !== null
	};
}

async function buildAttachmentPayloads(message: Message) {
	const autoEmbedAttachments: RenderAttachment[] = [];
	const richEmbeds: typeof message.embeds = [];
	const autoEmbedCanonicalUrls = new Set<string>();

	for (const embed of message.embeds) {
		const type = (embed.data as { type?: string }).type ?? 'rich';
		if (!autoEmbedTypes.has(type)) {
			richEmbeds.push(embed);
			continue;
		}

		if (embed.url) autoEmbedCanonicalUrls.add(embed.url.split('?')[0]);
		const rawData = embed.data as { image?: { url?: string; proxy_url?: string; width?: number; height?: number } };
		const url = rawData.image?.url ?? rawData.image?.proxy_url ?? embed.image?.url ?? embed.image?.proxyURL ?? embed.thumbnail?.url ?? embed.url;
		if (!url) continue;

		autoEmbedAttachments.push({
			id: `${message.id}-auto-${autoEmbedAttachments.length}`,
			url,
			name: url.split('/').pop()?.split('?')[0] ?? 'media',
			contentType: type === 'video' ? 'video/mp4' : /\.gif/i.test(url) || type === 'gifv' ? 'image/gif' : 'image/webp',
			width: rawData.image?.width ?? embed.image?.width ?? embed.thumbnail?.width ?? undefined,
			height: rawData.image?.height ?? embed.image?.height ?? embed.thumbnail?.height ?? undefined
		});
	}

	return {
		regularAttachments: [...message.attachments.values()].map(attachmentToRender),
		autoEmbedAttachments,
		richEmbeds,
		autoEmbedCanonicalUrls
	};
}

async function refreshDiscordUrls(client: Client, urls: string[]) {
	const map = new Map<string, string>(urls.map((url) => [url, url]));
	const refreshable = urls.filter((url) => /^https?:\/\/(?:cdn|media)\.discordapp\.(?:com|net)\/attachments\//.test(url));
	if (refreshable.length === 0) return map;

	try {
		const response = (await client.rest.post('/attachments/refresh-urls', {
			body: { attachment_urls: refreshable }
		})) as { refreshed_urls?: { original: string; refreshed: string }[] };

		for (const entry of response.refreshed_urls ?? []) map.set(entry.original, entry.refreshed);
	} catch {
		return map;
	}

	return map;
}
