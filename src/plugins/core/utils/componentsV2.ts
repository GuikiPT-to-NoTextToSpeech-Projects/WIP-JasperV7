import {
	ComponentType,
	MessageFlags,
	SeparatorSpacingSize,
	type APIComponentInContainer,
	type APIContainerComponent,
	type APIMediaGalleryComponent,
	type APIMessageTopLevelComponent,
	type APISeparatorComponent,
	type APITextDisplayComponent,
	type InteractionReplyOptions,
	type MessageCreateOptions,
	type MessageEditOptions,
	type MessageReplyOptions
} from 'discord.js';

const defaultAccentColor = 0x2f80ed;
const textDisplayMaxLength = 4_000;

export type ComponentsV2Variant = 'default' | 'success' | 'info' | 'warning' | 'danger';

const variantAccentColors: Record<ComponentsV2Variant, number> = {
	default: defaultAccentColor,
	success: 0x2ecc71,
	info: 0x2f80ed,
	warning: 0xf2c94c,
	danger: 0xeb5757
};

export interface ComponentsV2Image {
	url: string;
	description?: string;
	spoiler?: boolean;
}

export type ComponentsV2DocumentBlock =
	| { type: 'title'; content: string }
	| { type: 'description'; content: string }
	| { type: 'text'; content: string }
	| { type: 'image'; image: string | ComponentsV2Image }
	| { type: 'separator'; divider?: boolean; spacing?: SeparatorSpacingSize }
	| { type: 'raw'; component: APIComponentInContainer };

export interface ComponentsV2Document {
	version?: 1;
	title?: string;
	description?: string;
	image?: string | ComponentsV2Image;
	variant?: ComponentsV2Variant;
	accentColor?: number;
	spoiler?: boolean;
	blocks?: readonly ComponentsV2DocumentBlock[];
	containerComponents?: readonly APIComponentInContainer[];
	actionRows?: readonly APIMessageTopLevelComponent[];
	components?: readonly APIMessageTopLevelComponent[];
}

export interface ComponentsV2Options extends ComponentsV2Document {
	lines?: readonly string[];
	ephemeral?: boolean;
	allowedUserId?: string;
	allowedUserIds?: readonly string[];
	allowedRoleIds?: readonly string[];
}

export function componentsV2Message(options: ComponentsV2Options): MessageReplyOptions {
	return {
		components: renderComponentsV2(options),
		flags: MessageFlags.IsComponentsV2,
		allowedMentions: createAllowedMentions(options)
	};
}

export function componentsV2Send(options: ComponentsV2Options): MessageCreateOptions {
	return {
		components: renderComponentsV2(options),
		flags: MessageFlags.IsComponentsV2,
		allowedMentions: createAllowedMentions(options)
	};
}

export function componentsV2Interaction(options: ComponentsV2Options): InteractionReplyOptions {
	return {
		components: renderComponentsV2(options),
		flags: options.ephemeral ? [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral] : MessageFlags.IsComponentsV2,
		allowedMentions: createAllowedMentions(options)
	};
}

export function componentsV2Edit(options: ComponentsV2Options): MessageEditOptions {
	return {
		components: renderComponentsV2(options),
		flags: MessageFlags.IsComponentsV2,
		allowedMentions: createAllowedMentions(options)
	};
}

export function renderComponentsV2(document: ComponentsV2Document & { lines?: readonly string[] }): APIMessageTopLevelComponent[] {
	if (document.components?.length) return [...document.components];
	return [createContainer(document), ...(document.actionRows ?? [])];
}

function createContainer(document: ComponentsV2Document & { lines?: readonly string[] }): APIContainerComponent {
	const components = createContainerComponents(document);

	return {
		type: ComponentType.Container,
		accent_color: document.accentColor ?? variantAccentColors[document.variant ?? 'default'],
		spoiler: document.spoiler,
		components: components.length > 0 ? components : [createTextDisplay('\u200b')]
	};
}

function createContainerComponents(document: ComponentsV2Document & { lines?: readonly string[] }): APIComponentInContainer[] {
	const components: APIComponentInContainer[] = [];

	if (document.title) components.push(createTextDisplay(`# ${document.title}`));
	if (document.description) components.push(createTextDisplay(document.description));
	if (document.lines?.length) components.push(createTextDisplay(document.lines.join('\n')));
	if (document.image) components.push(createImageGallery(document.image));

	for (const block of document.blocks ?? []) {
		components.push(createBlockComponent(block));
	}

	components.push(...(document.containerComponents ?? []));
	return components;
}

function createBlockComponent(block: ComponentsV2DocumentBlock): APIComponentInContainer {
	switch (block.type) {
		case 'title':
			return createTextDisplay(`# ${block.content}`);
		case 'description':
		case 'text':
			return createTextDisplay(block.content);
		case 'image':
			return createImageGallery(block.image);
		case 'separator':
			return createSeparator(block);
		case 'raw':
			return block.component;
	}
}

function createTextDisplay(content: string): APITextDisplayComponent {
	const normalized = content.length > 0 ? content : '\u200b';
	return {
		type: ComponentType.TextDisplay,
		content: truncateTextDisplay(normalized)
	};
}

function createImageGallery(image: string | ComponentsV2Image): APIMediaGalleryComponent {
	const item = typeof image === 'string' ? { url: image } : image;

	return {
		type: ComponentType.MediaGallery,
		items: [
			{
				media: { url: item.url },
				description: item.description,
				spoiler: item.spoiler
			}
		]
	};
}

function createSeparator(block: Extract<ComponentsV2DocumentBlock, { type: 'separator' }>): APISeparatorComponent {
	return {
		type: ComponentType.Separator,
		divider: block.divider ?? true,
		spacing: block.spacing ?? SeparatorSpacingSize.Small
	};
}

function truncateTextDisplay(content: string) {
	return content.length <= textDisplayMaxLength ? content : `${content.slice(0, textDisplayMaxLength - 15)}\n... truncated`;
}

function createAllowedMentions(options: Pick<ComponentsV2Options, 'allowedUserId' | 'allowedUserIds' | 'allowedRoleIds'>) {
	const users = [...new Set([options.allowedUserId, ...(options.allowedUserIds ?? [])].filter((entry): entry is string => Boolean(entry)))];
	const roles = [...new Set(options.allowedRoleIds ?? [])];
	return { parse: [] as [], users, roles };
}
