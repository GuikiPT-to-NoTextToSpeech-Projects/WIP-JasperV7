import {
	ComponentType,
	MessageFlags,
	type APIEmbed,
	type APIMessageTopLevelComponent,
	type InteractionReplyOptions,
	type MessageMentionOptions
} from 'discord.js';
import { renderComponentsV2 } from '../../core/utils/componentsV2';

export interface SupportTagAllowedMentions {
	parse?: ('roles' | 'users' | 'everyone')[];
	users?: string[];
	roles?: string[];
	repliedUser?: boolean;
}

export interface SupportTagMessageData {
	version?: 1;
	content?: string | null;
	embeds?: APIEmbed[];
	components?: APIMessageTopLevelComponent[];
	flags?: number;
	allowedMentions?: SupportTagAllowedMentions;
}

export interface SupportTagMessageFields {
	name: string;
	title: string | null;
	content: string;
	footer?: string | null;
	imageUrl?: string | null;
	messageData?: SupportTagMessageData | null;
}

const allowedStoredFlags = MessageFlags.SuppressEmbeds | MessageFlags.SuppressNotifications | MessageFlags.IsComponentsV2;
const maxEmbeds = 10;
const maxTopLevelComponents = 40;
const maxNestedComponents = 40;
const maxEmbedsJsonLength = 30_000;
const maxComponentsJsonLength = 60_000;
const maxAllowedMentionsJsonLength = 2_000;

const supportUserPlaceholder = '{user}';

export function normalizeSupportTagMessageData(value: unknown): SupportTagMessageData {
	if (!isRecord(value)) throw new Error('Message data must be a JSON object.');

	const content = normalizeOptionalString(value.content, 'Content', 2_000);
	const flags = normalizeStoredFlags(value.flags);
	const embeds = normalizeJsonArray<APIEmbed>(value.embeds, 'Embeds', maxEmbeds, maxEmbedsJsonLength);
	const components = normalizeJsonArray<APIMessageTopLevelComponent>(
		value.components,
		'Components',
		maxTopLevelComponents,
		maxComponentsJsonLength
	);
	const allowedMentions = normalizeAllowedMentions(value.allowedMentions);
	const isComponentsV2 = hasFlag(flags ?? 0, MessageFlags.IsComponentsV2);

	if (!content && !embeds?.length && !components?.length) {
		throw new Error('Message data must include content, embeds, or components.');
	}

	if (isComponentsV2 && (content || embeds?.length)) {
		throw new Error('Components V2 messages cannot include content or embeds.');
	}

	if (components && countComponents(components) > maxNestedComponents) {
		throw new Error(`Components can include at most ${maxNestedComponents} total components.`);
	}

	return stripUndefined({ version: 1 as const, content, embeds, components, flags, allowedMentions });
}

export function createEditableSupportTagMessageData(tag: SupportTagMessageFields): SupportTagMessageData {
	return tag.messageData ?? createLegacySupportTagMessageData(tag);
}

export function createLegacySupportTagMessageData(tag: SupportTagMessageFields): SupportTagMessageData {
	return {
		version: 1,
		flags: MessageFlags.IsComponentsV2,
		components: renderComponentsV2({
			title: tag.title ?? tag.name,
			description: `${supportUserPlaceholder}\n\n${tag.content}`,
			image: tag.imageUrl ?? undefined,
			lines: tag.footer ? [`-# ${tag.footer}`] : undefined
		})
	};
}

export function buildSupportTagInteractionReply(
	tag: SupportTagMessageFields,
	userId: string | null,
	options: { ephemeral?: boolean } = {}
): InteractionReplyOptions {
	const messageData = createEditableSupportTagMessageData(tag);
	const rendered = renderSupportTagMessageData(messageData, userId);
	const baseFlags = rendered.flags ?? 0;
	const flags = options.ephemeral ? baseFlags | MessageFlags.Ephemeral : baseFlags;

	return {
		content: rendered.content,
		embeds: rendered.embeds,
		components: rendered.components,
		flags: flags || undefined,
		allowedMentions: rendered.allowedMentions
	};
}

export function renderSupportTagMessageData(messageData: SupportTagMessageData, userId: string | null) {
	const rendered = applySupportTagVariables(messageData, userId);
	const flags = normalizeStoredFlags(rendered.flags) ?? 0;
	const isComponentsV2 = hasFlag(flags, MessageFlags.IsComponentsV2);

	return {
		content: isComponentsV2 ? undefined : (rendered.content ?? undefined),
		embeds: isComponentsV2 ? undefined : rendered.embeds,
		components: rendered.components,
		flags,
		allowedMentions: createAllowedMentions(rendered.allowedMentions, userId)
	};
}

export function summarizeSupportTagMessageData(messageData: SupportTagMessageData): string {
	const parts: string[] = [];
	if (messageData.content) parts.push(messageData.content);

	for (const embed of messageData.embeds ?? []) {
		if (embed.title) parts.push(embed.title);
		if (embed.description) parts.push(embed.description);
		for (const field of embed.fields ?? []) {
			parts.push(field.name, field.value);
		}
		if (embed.footer?.text) parts.push(embed.footer.text);
	}

	collectComponentText(messageData.components ?? [], parts);

	const summary = parts.join('\n').replace(/\s+/g, ' ').trim();
	return summary ? summary.slice(0, 2_000) : 'Rich support tag';
}

function applySupportTagVariables(messageData: SupportTagMessageData, userId: string | null): SupportTagMessageData {
	return applyVariablesToValue(messageData, userId) as SupportTagMessageData;
}

function applyVariablesToValue(value: unknown, userId: string | null): unknown {
	if (typeof value === 'string') return applyVariablesToString(value, userId);
	if (Array.isArray(value)) return value.map((entry) => applyVariablesToValue(entry, userId));
	if (!isRecord(value)) return value;

	return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, applyVariablesToValue(entry, userId)]));
}

function applyVariablesToString(value: string, userId: string | null) {
	if (!userId) {
		return value
			.replace(/^\{(?:user|member)(?:\.mention)?\}\n\n/, '')
			.replace(/\{(?:user|member)(?:\.(?:mention|id|display_name|displayName))?\}/g, '')
			.trimStart();
	}

	return value
		.replace(/\{(?:user|member)(?:\.mention)?\}/g, `<@${userId}>`)
		.replace(/\{(?:user|member)\.id\}/g, userId)
		.replace(/\{(?:user|member)\.(?:display_name|displayName)\}/g, `<@${userId}>`);
}

function createAllowedMentions(allowedMentions: SupportTagAllowedMentions | undefined, userId: string | null): MessageMentionOptions {
	const normalized: SupportTagAllowedMentions = allowedMentions ? cloneJson(allowedMentions) : { parse: [] };
	if (userId && !normalized.parse?.includes('users')) {
		normalized.users = [...new Set([...(normalized.users ?? []), userId])];
	}

	return normalized as MessageMentionOptions;
}

function collectComponentText(components: APIMessageTopLevelComponent[], parts: string[]) {
	for (const component of components) {
		if (component.type === ComponentType.TextDisplay && 'content' in component && component.content) {
			parts.push(component.content);
		}

		if ('components' in component && Array.isArray(component.components)) {
			collectComponentText(component.components as APIMessageTopLevelComponent[], parts);
		}
	}
}

function normalizeOptionalString(value: unknown, label: string, maxLength: number) {
	if (value === undefined || value === null) return undefined;
	if (typeof value !== 'string') throw new Error(`${label} must be a string.`);
	if (value.length > maxLength) throw new Error(`${label} can be at most ${maxLength} characters.`);
	return value.trim() ? value : undefined;
}

function normalizeStoredFlags(value: unknown) {
	if (value === undefined || value === null) return undefined;
	if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) throw new Error('Message flags must be a positive integer.');
	return value & allowedStoredFlags;
}

function normalizeJsonArray<T>(value: unknown, label: string, maxItems: number, maxJsonLength: number): T[] | undefined {
	if (value === undefined || value === null) return undefined;
	if (!Array.isArray(value)) throw new Error(`${label} must be an array.`);
	if (value.length > maxItems) throw new Error(`${label} can include at most ${maxItems} items.`);

	const jsonLength = JSON.stringify(value).length;
	if (jsonLength > maxJsonLength) throw new Error(`${label} JSON is too large.`);
	return cloneJson(value) as T[];
}

function normalizeAllowedMentions(value: unknown): SupportTagAllowedMentions | undefined {
	if (value === undefined || value === null) return undefined;
	if (!isRecord(value)) throw new Error('Allowed mentions must be a JSON object.');
	if (JSON.stringify(value).length > maxAllowedMentionsJsonLength) throw new Error('Allowed mentions JSON is too large.');

	const allowedMentions: SupportTagAllowedMentions = {};
	if (Array.isArray(value.parse)) {
		allowedMentions.parse = value.parse.filter(
			(entry): entry is 'roles' | 'users' | 'everyone' => entry === 'roles' || entry === 'users' || entry === 'everyone'
		);
	}
	if (Array.isArray(value.users)) allowedMentions.users = value.users.filter((entry): entry is string => typeof entry === 'string');
	if (Array.isArray(value.roles)) allowedMentions.roles = value.roles.filter((entry): entry is string => typeof entry === 'string');
	if (typeof value.repliedUser === 'boolean') allowedMentions.repliedUser = value.repliedUser;

	return stripUndefined(allowedMentions);
}

function countComponents(components: APIMessageTopLevelComponent[]): number {
	let count = 0;
	for (const component of components) {
		count += 1;
		if ('components' in component && Array.isArray(component.components)) {
			count += countComponents(component.components as APIMessageTopLevelComponent[]);
		}
	}

	return count;
}

function hasFlag(flags: number, flag: MessageFlags) {
	return (flags & flag) === flag;
}

function cloneJson<T>(value: T): T {
	return JSON.parse(JSON.stringify(value)) as T;
}

function stripUndefined<T extends object>(value: T): T {
	return Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined)) as T;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}
