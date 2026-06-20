export interface StarEmbedderRenderAttachment {
	id: string;
	url: string;
	name: string;
	contentType: string;
	width?: number;
	height?: number;
	size?: number;
}

export interface StarEmbedderRenderEmbedField {
	name: string;
	value: string;
	inline?: boolean;
}

export interface StarEmbedderRenderEmbed {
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
	fields?: StarEmbedderRenderEmbedField[];
	provider?: string;
}

export interface StarEmbedderRenderReaction {
	name: string;
	emojiUrl?: string;
	count: number;
	isCustom: boolean;
}

export interface StarEmbedderRenderReply {
	authorName: string;
	avatarUrl: string;
	roleColor?: string;
	content: string;
	attachment: boolean;
	edited: boolean;
}

export interface StarEmbedderRenderAuthor {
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

export interface StarEmbedderRenderSticker {
	id: string;
	name: string;
	url: string;
}

export interface StarEmbedderRenderPayload {
	message: {
		id: string;
		author: StarEmbedderRenderAuthor;
		content: string;
		attachments: StarEmbedderRenderAttachment[];
		embeds: StarEmbedderRenderEmbed[];
		reactions: StarEmbedderRenderReaction[];
		reply?: StarEmbedderRenderReply;
		stickers?: StarEmbedderRenderSticker[];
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
