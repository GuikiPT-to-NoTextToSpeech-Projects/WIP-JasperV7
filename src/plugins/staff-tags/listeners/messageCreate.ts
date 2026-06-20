import { ApplyOptions } from '@sapphire/decorators';
import { Events, Listener } from '@sapphire/framework';
import { PermissionFlagsBits, type Message } from 'discord.js';
import { DefaultPrefix } from '../../../lib/constants';
import { componentsV2Message, type ComponentsV2Variant } from '../../core/utils/componentsV2';
import { createEditableSupportTagMessageData, renderSupportTagMessageData } from '../../support/lib/supportTagMessages';
import { staffTagsPermissionPolicies } from '../permissions';

@ApplyOptions<Listener.Options>({ name: 'staffTagsMessageCreate', event: Events.MessageCreate })
export class StaffTagsMessageCreateListener extends Listener<typeof Events.MessageCreate> {
  public override async run(message: Message) {
    if (!message.guildId || message.author.bot || !message.content) return;

    // Log the message for debugging
    this.container.logger.debug(`[StaffTags] Processing message: ${message.content} from ${message.author.id} in ${message.guildId}/${message.channelId}`);

    const prefix = (await this.container.services.guildConfig?.config.getPrefix(message.guildId)) ?? DefaultPrefix;
    const command = extractCommandName(message.content, prefix);
    this.container.logger.debug(`[StaffTags] Extracted command: ${JSON.stringify(command)} with prefix: ${prefix}`);
    if (!command) return;

    const normalizedName = normalizeCommandName(command.name);
    this.container.logger.debug(`[StaffTags] Normalized command name: ${normalizedName}`);
    if (!normalizedName) return;

    const tag = await this.container.services.staffTags!.tags.findTagByName(message.guildId, normalizedName).catch(() => null);
    if (!tag) {
      this.container.logger.debug(`[StaffTags] Tag not found: ${normalizedName} in guild ${message.guildId}`);
      await this.replyWithNotice(message, {
        title: 'Command Not Found',
        description: `No staff tag command named \`${command.name}\` was found.`,
        variant: 'warning'
      }).catch(() => undefined);
      return;
    }
    
    this.container.logger.debug(`[StaffTags] Found tag: ${tag.name} (${tag.id}) in guild ${message.guildId}`);

    const enabled = await this.container.services.guildConfig?.config.isPluginEnabled(message.guildId, 'staff-tags');
    this.container.logger.debug(`[StaffTags] Plugin enabled: ${enabled} for guild ${message.guildId}`);
    if (!enabled) {
      if (message.member?.permissions.has(PermissionFlagsBits.ManageGuild)) {
        await this.replyWithNotice(message, {
          title: 'Staff Tags Disabled',
          description: `The staff tag command \`${command.prefix}${tag.name}\` exists, but Staff Tags is disabled for this guild. Enable the plugin in the dashboard before using it.`,
          variant: 'warning'
        });
      }
      return;
    }

    const allowed = await this.canUseStaffTag(message, tag.name);
    this.container.logger.debug(`[StaffTags] User ${message.author.id} allowed to use tag ${tag.name}: ${allowed}`);
    if (!allowed) {
      await this.replyWithNotice(message, {
        title: 'Command Denied',
        description: `You do not have permission to use the staff tag command \`${command.prefix}${tag.name}\`.`,
        variant: 'danger'
      });
      return;
    }
    const channel = message.channel;
    this.container.logger.debug(`[StaffTags] Channel type: ${channel.type}, isTextBased: ${channel.isTextBased()}, has send: ${'send' in channel}`);
    if (!channel.isTextBased() || !('send' in channel)) return;

    try {
      const messageData = createEditableSupportTagMessageData(tag);
      const rendered = renderSupportTagMessageData(messageData, message.author.id);
      this.container.logger.debug(`[StaffTags] Rendered tag data: content=${!!rendered.content}, embeds=${rendered.embeds?.length}, components=${rendered.components?.length}, flags=${rendered.flags}`);
      const payload: Record<string, unknown> = {};
      if (rendered.content) payload.content = rendered.content;
      if (rendered.embeds?.length) payload.embeds = rendered.embeds;
      if (rendered.components?.length) payload.components = rendered.components;
      if (rendered.flags) payload.flags = rendered.flags;
      if (rendered.allowedMentions) payload.allowedMentions = rendered.allowedMentions;
      this.container.logger.debug(`[StaffTags] Payload keys: ${Object.keys(payload).join(', ')}`);
      if (!payload.content && !payload.embeds && !payload.components) {
        this.container.logger.error(`Staff tag '${tag.name}' in guild ${message.guildId} has no content, embeds, or components.`);
        return;
      }
      await channel.send(payload as Parameters<typeof channel.send>[0]);
      this.container.logger.debug(`[StaffTags] Successfully sent tag ${tag.name} in ${message.guildId}/${message.channelId}`);
      await this.container.services.staffTags!.tags.markUsed(tag);
      this.container.logger.debug(`[StaffTags] sent staff tag ${tag.name} in ${message.guildId}/${message.channelId}`);
    } catch (error) {
      this.container.logger.error(`Staff tag '${tag.name}' failed in guild ${message.guildId}:`, error);
      await this.replyWithNotice(message, {
        title: 'Command Failed',
        description: `Staff tag \`${command.prefix}${tag.name}\` could not be sent. Check the bot's permissions and try again.`,
        variant: 'danger'
      }).catch(() => undefined);
    }
  }

  private async canUseStaffTag(message: Message, tagName: string) {
    if (!message.guildId || !message.member) return false;

    const policy = await this.container.services.guildConfig!.pluginPermissions.getEffectivePolicy(
      message.guildId,
      'staff-tags',
      'use',
      staffTagsPermissionPolicies.use
    );
    const result = await this.container.services.guildConfig!.accessPolicy.canUseFeature({
      guildId: message.guildId,
      userId: message.author.id,
      memberRoleIds: message.member.roles.cache.keys(),
      channelId: message.channelId,
      parentChannelId: getParentChannelId(message.channel),
      hasManageGuild: message.member.permissions.has(PermissionFlagsBits.ManageGuild),
      policy
    });

    if (!result.allowed) {
      this.container.logger.debug(`[StaffTags] ${message.author.id} denied for ${tagName} in ${message.guildId}/${message.channelId}`);
    }

    return result.allowed;
  }

  private async replyWithNotice(message: Message, options: { title: string; description: string; variant: ComponentsV2Variant }) {
    try {
      await message.reply(
        componentsV2Message({
          title: options.title,
          description: options.description,
          variant: options.variant,
          allowedUserId: message.author.id
        })
      );
    } catch (error) {
      this.container.logger.debug(`[StaffTags] failed to reply to ${message.author.id} in ${message.guildId}/${message.channelId}`, error);
    }
  }
}

function extractCommandName(content: string, prefix: string) {
  const prefixes = [...new Set([prefix, DefaultPrefix].filter(Boolean))];
  const matchedPrefix = prefixes.find((entry) => content.startsWith(entry));
  if (!matchedPrefix) return null;

  const withoutPrefix = content.slice(matchedPrefix.length).trimStart();
  const name = withoutPrefix.split(/\s+/)[0] ?? null;
  return name ? { name, prefix: matchedPrefix } : null;
}

function normalizeCommandName(input: string) {
  const normalized = input.trim().toLowerCase();
  return /^[a-z0-9][a-z0-9._-]{0,63}$/.test(normalized) ? normalized : null;
}

function getParentChannelId(channel: Message['channel']) {
  if (typeof channel !== 'object' || channel === null || !('parentId' in channel)) return null;
  const parentId = (channel as { parentId?: unknown }).parentId;
  return typeof parentId === 'string' ? parentId : null;
}
