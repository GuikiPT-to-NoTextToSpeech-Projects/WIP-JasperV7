import { ApplyOptions } from '@sapphire/decorators';
import { Command, CommandOptionsRunTypeEnum } from '@sapphire/framework';
import {
	AttachmentBuilder,
	PermissionFlagsBits,
	type APIInteractionGuildMember,
	type AutocompleteInteraction,
	type GuildMember,
	type User
} from 'discord.js';
import { componentsV2Interaction, type ComponentsV2Options } from '../../core/utils/componentsV2';
import { buildSupportTagInteractionReply, createEditableSupportTagMessageData } from '../lib/supportTagMessages';
import { supportPermissionPolicies } from '../permissions';
import { SupportTagDuplicateNameError, SupportTagValidationError, type ImportSupportTagInput } from '../services/SupportTagService';

const tagContentMaxLength = 2_000;
const tagSubcommandPermissions = {
	create: {
		permissionKey: 'tag-write',
		policy: supportPermissionPolicies.tagWrite,
		deniedMessage: 'You need tag editing, admin, or Manage Server access to edit tags.'
	},
	edit: {
		permissionKey: 'tag-write',
		policy: supportPermissionPolicies.tagWrite,
		deniedMessage: 'You need tag editing, admin, or Manage Server access to edit tags.'
	},
	import: {
		permissionKey: 'tag-write',
		policy: supportPermissionPolicies.tagWrite,
		deniedMessage: 'You need tag editing, admin, or Manage Server access to import tags.'
	},
	delete: {
		permissionKey: 'tag-delete',
		policy: supportPermissionPolicies.tagDelete,
		deniedMessage: 'You need tag deletion, admin, or Manage Server access to delete tags.'
	},
	raw: {
		permissionKey: 'tag-read',
		policy: supportPermissionPolicies.tagRead,
		deniedMessage: 'You need tag library, admin, or Manage Server access to inspect tags.'
	},
	info: {
		permissionKey: 'tag-read',
		policy: supportPermissionPolicies.tagRead,
		deniedMessage: 'You need tag library, admin, or Manage Server access to inspect tags.'
	},
	export: {
		permissionKey: 'tag-read',
		policy: supportPermissionPolicies.tagRead,
		deniedMessage: 'You need tag library, admin, or Manage Server access to export tags.'
	}
} as const;

@ApplyOptions<Command.Options>({
	description: 'Manage reusable support tags.',
	requiredClientPermissions: ['SendMessages'],
	runIn: [CommandOptionsRunTypeEnum.GuildAny]
})
export class UserCommand extends Command {
	public override registerApplicationCommands(registry: Command.Registry) {
		registry.registerChatInputCommand((builder) =>
			builder
				.setName(this.name)
				.setDescription(this.description)
				.addSubcommand((subcommand) =>
					subcommand
						.setName('create')
						.setDescription('Create a reusable support tag.')
						.addStringOption((option) => option.setName('name').setDescription('Tag name.').setRequired(true).setMaxLength(64))
						.addStringOption((option) =>
							option.setName('content').setDescription('Tag content.').setRequired(true).setMaxLength(tagContentMaxLength)
						)
						.addStringOption((option) => option.setName('title').setDescription('Optional display title.').setMaxLength(256))
						.addStringOption((option) => option.setName('footer').setDescription('Optional footer text.').setMaxLength(2048))
						.addStringOption((option) => option.setName('image-url').setDescription('Optional image URL.').setMaxLength(1024))
				)
				.addSubcommand((subcommand) => subcommand.setName('list').setDescription('List support tags in this server.'))
				.addSubcommand((subcommand) =>
					subcommand
						.setName('use')
						.setDescription('Send a support tag to the current channel.')
						.addStringOption((option) =>
							option.setName('name').setDescription('Tag name.').setRequired(true).setMaxLength(64).setAutocomplete(true)
						)
						.addUserOption((option) => option.setName('user').setDescription('User to mention with the tag.'))
				)
				.addSubcommand((subcommand) =>
					subcommand
						.setName('show')
						.setDescription('Preview a support tag.')
						.addStringOption((option) =>
							option.setName('name').setDescription('Tag name.').setRequired(true).setMaxLength(64).setAutocomplete(true)
						)
						.addBooleanOption((option) => option.setName('ephemeral').setDescription('Show only to you.'))
				)
				.addSubcommand((subcommand) =>
					subcommand
						.setName('edit')
						.setDescription('Edit an existing support tag.')
						.addStringOption((option) =>
							option.setName('name').setDescription('Current tag name.').setRequired(true).setMaxLength(64).setAutocomplete(true)
						)
						.addStringOption((option) => option.setName('new-name').setDescription('New tag name.').setMaxLength(64))
						.addStringOption((option) => option.setName('content').setDescription('New tag content.').setMaxLength(tagContentMaxLength))
						.addStringOption((option) => option.setName('title').setDescription('New display title.').setMaxLength(256))
						.addStringOption((option) => option.setName('footer').setDescription('New footer text.').setMaxLength(2048))
						.addStringOption((option) => option.setName('image-url').setDescription('New image URL.').setMaxLength(1024))
				)
				.addSubcommand((subcommand) =>
					subcommand
						.setName('delete')
						.setDescription('Delete a support tag.')
						.addStringOption((option) =>
							option.setName('name').setDescription('Tag name.').setRequired(true).setMaxLength(64).setAutocomplete(true)
						)
				)
				.addSubcommand((subcommand) =>
					subcommand
						.setName('raw')
						.setDescription('Show a tag as JSON.')
						.addStringOption((option) =>
							option.setName('name').setDescription('Tag name.').setRequired(true).setMaxLength(64).setAutocomplete(true)
						)
				)
				.addSubcommand((subcommand) =>
					subcommand
						.setName('info')
						.setDescription('Show tag metadata and usage stats.')
						.addStringOption((option) =>
							option.setName('name').setDescription('Tag name.').setRequired(true).setMaxLength(64).setAutocomplete(true)
						)
				)
				.addSubcommand((subcommand) => subcommand.setName('export').setDescription('Export support tags as JSON.'))
				.addSubcommand((subcommand) =>
					subcommand
						.setName('import')
						.setDescription('Import support tags from JSON.')
						.addStringOption((option) =>
							option.setName('payload').setDescription('JSON array from /tag export.').setRequired(true).setMaxLength(4_000)
						)
						.addBooleanOption((option) => option.setName('overwrite').setDescription('Delete existing tags before import.'))
						.addBooleanOption((option) => option.setName('confirm-overwrite').setDescription('Required when overwrite is true.'))
				)
		);
	}

	public override async autocompleteRun(interaction: AutocompleteInteraction) {
		if (!interaction.guildId) return interaction.respond([]);
		const focused = String(interaction.options.getFocused() ?? '').toLowerCase();
		const tags = await this.container.services.support!.tags.listTags(interaction.guildId);
		return interaction.respond(
			tags
				.filter((tag) => tag.name.includes(focused) || tag.title?.toLowerCase().includes(focused))
				.slice(0, 25)
				.map((tag) => ({ name: tag.title ? `${tag.name} - ${tag.title}` : tag.name, value: tag.name }))
		);
	}

	public override async chatInputRun(interaction: Command.ChatInputCommandInteraction) {
		if (!interaction.guildId)
			return interaction.reply(componentsV2Interaction({ title: 'Tags', description: 'Tags can only be used in a server.', ephemeral: true }));

		const subcommand = interaction.options.getSubcommand(true);
		const accessError = await this.checkTagAccess(interaction, subcommand);
		if (accessError) return interaction.reply(componentsV2Interaction({ ...accessError, ephemeral: true }));

		try {
			switch (subcommand) {
				case 'create':
					return interaction.reply(
						componentsV2Interaction({
							...(await this.createTag(interaction, interaction.guildId, interaction.user.id)),
							ephemeral: true
						})
					);
				case 'list':
					return interaction.reply(componentsV2Interaction({ ...(await this.listTags(interaction.guildId)), ephemeral: true }));
				case 'use':
					return this.replyWithRenderedTag(
						interaction,
						interaction.guildId,
						interaction.options.getString('name', true),
						interaction.options.getUser('user'),
						true,
						false
					);
				case 'show':
					return this.replyWithRenderedTag(
						interaction,
						interaction.guildId,
						interaction.options.getString('name', true),
						interaction.options.getUser('user'),
						false,
						interaction.options.getBoolean('ephemeral') ?? true
					);
				case 'edit':
					return interaction.reply(
						componentsV2Interaction({ ...(await this.editTag(interaction, interaction.guildId, interaction.user.id)), ephemeral: true })
					);
				case 'delete':
					return interaction.reply(
						componentsV2Interaction({ ...(await this.deleteTag(interaction, interaction.guildId)), ephemeral: true })
					);
				case 'raw':
					return interaction.reply(componentsV2Interaction({ ...(await this.rawTag(interaction, interaction.guildId)), ephemeral: true }));
				case 'info':
					return interaction.reply(componentsV2Interaction({ ...(await this.infoTag(interaction, interaction.guildId)), ephemeral: true }));
				case 'export':
					return this.exportTags(interaction, interaction.guildId);
				case 'import':
					return interaction.reply(
						componentsV2Interaction({
							...(await this.importTags(interaction, interaction.guildId, interaction.user.id)),
							ephemeral: true
						})
					);
				default:
					return interaction.reply(componentsV2Interaction({ title: 'Tags', description: 'Unknown tag subcommand.', ephemeral: true }));
			}
		} catch (error) {
			if (error instanceof SupportTagValidationError || error instanceof SupportTagDuplicateNameError) {
				return interaction.reply(componentsV2Interaction({ title: 'Tags', description: error.message, ephemeral: true }));
			}

			this.container.logger.error('Support tag command failed', error);
			return interaction.reply(
				componentsV2Interaction({ title: 'Tags', description: 'An error occurred while handling that tag command.', ephemeral: true })
			);
		}
	}

	private async createTag(interaction: Command.ChatInputCommandInteraction, guildId: string, userId: string): Promise<ComponentsV2Options> {
		const tag = await this.container.services.support!.tags.createTag({
			guildId,
			userId,
			name: interaction.options.getString('name', true),
			title: interaction.options.getString('title'),
			content: interaction.options.getString('content', true),
			footer: interaction.options.getString('footer'),
			imageUrl: interaction.options.getString('image-url')
		});

		void this.container.services
			.core!.audit.record({
				guildId,
				actorId: userId,
				action: 'support_tag.create',
				targetType: 'support_tag',
				targetId: tag.name,
				metadata: { title: tag.title, hasFooter: Boolean(tag.footer), hasImage: Boolean(tag.imageUrl) }
			})
			.catch(() => undefined);

		return { title: 'Tag Created', description: `Created \`${tag.name}\`.`, variant: 'success' };
	}

	private async listTags(guildId: string): Promise<ComponentsV2Options> {
		const tags = await this.container.services.support!.tags.listTags(guildId);
		if (tags.length === 0) return { title: 'Tags', description: 'No support tags have been created yet.' };

		return {
			title: 'Tags',
			description: `${tags.length} support tag(s).`,
			lines: tags.slice(0, 25).map((tag) => `**${tag.name}**${tag.title ? `\n${tag.title}` : ''}\n${tag.uses} use(s)`)
		};
	}

	private async replyWithRenderedTag(
		interaction: Command.ChatInputCommandInteraction,
		guildId: string,
		name: string,
		user: User | null,
		markUsed: boolean,
		ephemeral: boolean
	) {
		const tag = await this.container.services.support!.tags.findTagByName(guildId, name);
		if (!tag) {
			return interaction.reply(
				componentsV2Interaction({
					title: 'Tags',
					description: `No support tag named \`${name}\` was found.`,
					ephemeral: true,
					variant: 'warning'
				})
			);
		}

		if (markUsed) await this.container.services.support!.tags.markUsed(tag);
		return interaction.reply(buildSupportTagInteractionReply(tag, user?.id ?? null, { ephemeral }));
	}

	private async editTag(interaction: Command.ChatInputCommandInteraction, guildId: string, userId: string): Promise<ComponentsV2Options> {
		const name = interaction.options.getString('name', true);
		const newName = interaction.options.getString('new-name') ?? undefined;
		const title = interaction.options.getString('title') ?? undefined;
		const content = interaction.options.getString('content') ?? undefined;
		const footer = interaction.options.getString('footer') ?? undefined;
		const imageUrl = interaction.options.getString('image-url') ?? undefined;

		if (!newName && title === undefined && content === undefined && footer === undefined && imageUrl === undefined) {
			return { title: 'Tags', description: 'Provide at least one field to update.' };
		}

		const resetsRichPayload = title !== undefined || content !== undefined || footer !== undefined || imageUrl !== undefined;
		const tag = await this.container.services.support!.tags.updateTag(guildId, name, {
			name: newName,
			title,
			content,
			footer,
			imageUrl,
			messageData: resetsRichPayload ? null : undefined,
			userId
		});
		if (!tag) return { title: 'Tags', description: `No support tag named \`${name}\` was found.`, variant: 'warning' };

		void this.container.services
			.core!.audit.record({
				guildId,
				actorId: userId,
				action: 'support_tag.update',
				targetType: 'support_tag',
				targetId: tag.name,
				metadata: { previousName: name, renamed: name !== tag.name }
			})
			.catch(() => undefined);

		return { title: 'Tag Updated', description: `Updated \`${tag.name}\`.`, variant: 'success' };
	}

	private async deleteTag(interaction: Command.ChatInputCommandInteraction, guildId: string): Promise<ComponentsV2Options> {
		const name = interaction.options.getString('name', true);
		const deleted = await this.container.services.support!.tags.deleteTag(guildId, name);
		if (!deleted) return { title: 'Tags', description: `No support tag named \`${name}\` was found.`, variant: 'warning' };

		void this.container.services
			.core!.audit.record({
				guildId,
				actorId: interaction.user.id,
				action: 'support_tag.delete',
				targetType: 'support_tag',
				targetId: deleted.name
			})
			.catch(() => undefined);

		return { title: 'Tag Deleted', description: `Deleted \`${deleted.name}\`.`, variant: 'success' };
	}

	private async rawTag(interaction: Command.ChatInputCommandInteraction, guildId: string): Promise<ComponentsV2Options> {
		const name = interaction.options.getString('name', true);
		const tag = await this.container.services.support!.tags.findTagByName(guildId, name);
		if (!tag) return { title: 'Tags', description: `No support tag named \`${name}\` was found.`, variant: 'warning' };

		return {
			title: `Tag: ${tag.name}`,
			description: codeBlock(JSON.stringify(toExportEntry(tag), null, 2))
		};
	}

	private async infoTag(interaction: Command.ChatInputCommandInteraction, guildId: string): Promise<ComponentsV2Options> {
		const name = interaction.options.getString('name', true);
		const tag = await this.container.services.support!.tags.findTagByName(guildId, name);
		if (!tag) return { title: 'Tags', description: `No support tag named \`${name}\` was found.`, variant: 'warning' };

		return {
			title: `Tag Info: ${tag.name}`,
			description: tag.title ?? 'No display title set.',
			lines: [
				`Created by: <@${tag.createdBy}>`,
				`Updated by: <@${tag.updatedBy}>`,
				`Uses: ${tag.uses}`,
				`Created: <t:${Math.floor(tag.createdAt.getTime() / 1000)}:R>`,
				`Updated: <t:${Math.floor(tag.updatedAt.getTime() / 1000)}:R>`,
				tag.lastUsedAt ? `Last used: <t:${Math.floor(tag.lastUsedAt.getTime() / 1000)}:R>` : 'Last used: never',
				tag.footer ? 'Footer: set' : 'Footer: unset',
				tag.imageUrl ? 'Image: set' : 'Image: unset'
			]
		};
	}

	private async exportTags(interaction: Command.ChatInputCommandInteraction, guildId: string) {
		const tags = await this.container.services.support!.tags.listTags(guildId);
		const attachment = new AttachmentBuilder(Buffer.from(JSON.stringify(tags.map(toExportEntry), null, 2), 'utf8'), {
			name: `support-tags-${guildId}.json`
		});

		return interaction.reply({
			...componentsV2Interaction({ title: 'Tags Exported', description: `Exported ${tags.length} support tag(s).`, ephemeral: true }),
			files: [attachment]
		});
	}

	private async importTags(interaction: Command.ChatInputCommandInteraction, guildId: string, userId: string): Promise<ComponentsV2Options> {
		const payload = interaction.options.getString('payload', true);
		const parsed = parseImportPayload(payload);
		if (!Array.isArray(parsed)) return { title: 'Tags', description: 'Import payload must be a JSON array.' };
		if (parsed.length > 100) return { title: 'Tags', description: 'Import payload can contain at most 100 tags.', variant: 'warning' };

		const cooldown = this.container.services.core!.rateLimits.consume({
			bucket: 'support_tag.import',
			key: `guild:${guildId}:user:${userId}`,
			limit: 2,
			windowMs: 300_000
		});
		if (!cooldown.allowed) {
			return {
				title: 'Tags Import',
				description: `Slow down. Try importing again in ${Math.ceil(cooldown.retryAfterMs / 1000)} second(s).`,
				variant: 'warning'
			};
		}

		const overwrite = interaction.options.getBoolean('overwrite') ?? false;
		if (overwrite && !interaction.options.getBoolean('confirm-overwrite')) {
			return {
				title: 'Tags Import',
				description: 'Set `confirm-overwrite` to true when using overwrite. This prevents accidental tag wipes.',
				variant: 'warning'
			};
		}

		const entries = parsed.filter(isImportEntry);
		if (entries.length === 0) return { title: 'Tags', description: 'No valid tag entries were found in that payload.', variant: 'warning' };

		const summary = await this.container.services.support!.tags.importTags(guildId, entries, overwrite, userId);
		const invalid = parsed.length - entries.length;

		void this.container.services
			.core!.audit.record({
				guildId,
				actorId: userId,
				action: 'support_tag.import',
				targetType: 'support_tags',
				metadata: { overwrite, created: summary.created, updated: summary.updated, skipped: summary.skipped + invalid }
			})
			.catch(() => undefined);

		return {
			title: 'Tags Imported',
			description: `Created ${summary.created}, updated ${summary.updated}, skipped ${summary.skipped + invalid}.`,
			variant: 'success'
		};
	}

	private async checkTagAccess(interaction: Command.ChatInputCommandInteraction, subcommand: string): Promise<ComponentsV2Options | null> {
		const tagPermission = tagSubcommandPermissions[subcommand as keyof typeof tagSubcommandPermissions];
		const policy = tagPermission
			? await this.container.services.guildConfig!.pluginPermissions.getEffectivePolicy(
					interaction.guildId!,
					'support',
					tagPermission.permissionKey,
					tagPermission.policy
				)
			: await this.container.services.guildConfig!.pluginPermissions.getEffectivePolicy(
					interaction.guildId!,
					'support',
					'tag-use',
					supportPermissionPolicies.tagUse
				);
		const result = await this.container.services.guildConfig!.accessPolicy.canUseFeature({
			guildId: interaction.guildId,
			userId: interaction.user.id,
			memberRoleIds: getMemberRoleIds(interaction.member),
			channelId: interaction.channelId,
			parentChannelId: getParentChannelId(interaction.channel),
			hasManageGuild: interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild) ?? false,
			policy
		});

		if (result.allowed) return null;
		return {
			title: 'Tags',
			description: tagPermission ? tagPermission.deniedMessage : 'Tags are not enabled in this channel.',
			variant: 'danger'
		};
	}
}

function getMemberRoleIds(member: GuildMember | APIInteractionGuildMember | null) {
	if (!member) return [];
	if ('roles' in member && Array.isArray(member.roles)) return member.roles;
	return [...(member as GuildMember).roles.cache.keys()];
}

function getParentChannelId(channel: unknown) {
	if (typeof channel !== 'object' || channel === null || !('parentId' in channel)) return null;
	const parentId = (channel as { parentId?: unknown }).parentId;
	return typeof parentId === 'string' ? parentId : null;
}

function toExportEntry(tag: { name: string; title: string | null; content: string; footer?: string | null; imageUrl?: string | null }) {
	return {
		name: tag.name,
		title: tag.title,
		content: tag.content,
		footer: tag.footer ?? null,
		imageUrl: tag.imageUrl ?? null,
		messageData: createEditableSupportTagMessageData(tag)
	};
}

function isImportEntry(value: unknown): value is ImportSupportTagInput {
	if (typeof value !== 'object' || value === null) return false;
	const entry = value as Partial<ImportSupportTagInput>;
	return typeof entry.name === 'string' && (typeof entry.content === 'string' || typeof entry.messageData === 'object');
}

function parseImportPayload(payload: string) {
	try {
		return JSON.parse(payload) as unknown;
	} catch {
		throw new SupportTagValidationError('Import payload must be valid JSON.');
	}
}

function codeBlock(content: string) {
	const truncated = content.length > 1_900 ? `${content.slice(0, 1_897)}...` : content;
	return `\`\`\`json\n${truncated}\n\`\`\``;
}
