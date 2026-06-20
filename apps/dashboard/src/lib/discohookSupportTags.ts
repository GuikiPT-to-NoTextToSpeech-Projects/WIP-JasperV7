import type { SupportTagEmbed, SupportTagMessageData } from '@/lib/types';

export const supportTagComponentsV2Flag = 32_768;

export interface DiscohookQueryMessage {
	_id?: string;
	name?: string;
	data: DiscohookMessageData;
}

interface DiscohookMessageData {
	content?: string | null;
	embeds?: SupportTagEmbed[] | null;
	components?: unknown[];
	flags?: number;
	allowed_mentions?: DiscohookAllowedMentions;
}

interface DiscohookAllowedMentions {
	parse?: ('roles' | 'users' | 'everyone')[];
	users?: string[];
	roles?: string[];
	replied_user?: boolean;
}

export function supportTagMessageDataToDiscohookMessages(messageData: SupportTagMessageData | null | undefined): DiscohookQueryMessage[] {
	return [
		{
			data: stripUndefined({
				content: messageData?.content ?? undefined,
				embeds: messageData?.embeds,
				components: messageData?.components,
				flags: messageData?.flags,
				allowed_mentions: allowedMentionsToDiscohook(messageData?.allowedMentions)
			})
		}
	];
}

export function discohookMessagesToSupportTagMessageData(messages: unknown): SupportTagMessageData {
	if (!Array.isArray(messages) || messages.length === 0) throw new Error('Discohook did not return a message.');
	const first = messages[0] as { data?: DiscohookMessageData };
	if (!first?.data || typeof first.data !== 'object') throw new Error('Discohook returned invalid message data.');

	const content = typeof first.data.content === 'string' && first.data.content.trim() ? first.data.content : undefined;
	const embeds = Array.isArray(first.data.embeds) && first.data.embeds.length ? first.data.embeds : undefined;
	const components = Array.isArray(first.data.components) && first.data.components.length ? first.data.components : undefined;
	const flags = typeof first.data.flags === 'number' && Number.isInteger(first.data.flags) ? first.data.flags : undefined;
	const allowedMentions = allowedMentionsFromDiscohook(first.data.allowed_mentions);

	if (!content && !embeds?.length && !components?.length) throw new Error('Tag message needs content, embeds, or components.');
	if (isComponentsV2Flags(flags) && (content || embeds?.length)) {
		throw new Error('Components V2 tags cannot include standard content or embeds.');
	}

	return stripUndefined({ version: 1 as const, content, embeds, components, flags, allowedMentions });
}

export function discohookMessageType(messageData: SupportTagMessageData | null | undefined): 'standard' | 'components-v2' {
	return isComponentsV2SupportTagMessageData(messageData) ? 'components-v2' : 'standard';
}

export function isComponentsV2SupportTagMessageData(messageData: SupportTagMessageData | null | undefined) {
	return isComponentsV2Flags(messageData?.flags);
}

function isComponentsV2Flags(flags: number | undefined) {
	return Boolean((flags ?? 0) & supportTagComponentsV2Flag);
}

function allowedMentionsToDiscohook(allowedMentions: SupportTagMessageData['allowedMentions']): DiscohookAllowedMentions | undefined {
	if (!allowedMentions) return undefined;
	return stripUndefined({
		parse: allowedMentions.parse,
		users: allowedMentions.users,
		roles: allowedMentions.roles,
		replied_user: allowedMentions.repliedUser
	});
}

function allowedMentionsFromDiscohook(allowedMentions: DiscohookAllowedMentions | undefined): SupportTagMessageData['allowedMentions'] | undefined {
	if (!allowedMentions) return undefined;
	return stripUndefined({
		parse: allowedMentions.parse,
		users: allowedMentions.users,
		roles: allowedMentions.roles,
		repliedUser: allowedMentions.replied_user
	});
}

function stripUndefined<T extends object>(value: T): T {
	return Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined)) as T;
}
