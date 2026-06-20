import { and, asc, eq, sql } from 'drizzle-orm';
import type { JasperDatabase } from '../../../lib/database';
import { guilds } from '../../guild-config/database/schema';
import {
  createEditableSupportTagMessageData,
  normalizeSupportTagMessageData,
  summarizeSupportTagMessageData,
  type SupportTagMessageData
} from '../../support/lib/supportTagMessages';
import { staffTags, type StaffTag } from '../database/schema';

export interface CreateStaffTagInput {
  guildId: string;
  name: string;
  title?: string | null;
  content?: string;
  footer?: string | null;
  imageUrl?: string | null;
  messageData?: SupportTagMessageData | null;
  userId: string;
}

export interface UpdateStaffTagInput {
  name?: string;
  title?: string | null;
  content?: string;
  footer?: string | null;
  imageUrl?: string | null;
  messageData?: SupportTagMessageData | null;
  userId: string;
}

export class StaffTagDuplicateNameError extends Error {
  public constructor(name: string) {
    super(`A staff tag command named '${name}' already exists.`);
    this.name = 'StaffTagDuplicateNameError';
  }
}

export class StaffTagValidationError extends Error {
  public constructor(message: string) {
    super(message);
    this.name = 'StaffTagValidationError';
  }
}

const reservedCommandNames = new Set([
  'audit-log',
  'automod-check',
  'command-blacklist',
  'config',
  'eval',
  'help',
  'is_done',
  'no_response',
  'ping',
  'plugins',
  'remind',
  'reminders',
  'reminder-list',
  'resolve',
  'settings',
  'skullboard',
  'snipe',
  'support',
  'tag',
  'topic',
  'topic-ai',
  'virustotal'
]);

export class StaffTagService {
  public constructor(private readonly database: JasperDatabase) { }

  public normalizeName(input: string) {
    const name = input.trim().toLowerCase().replace(/\s+/g, '-');
    if (!name) throw new StaffTagValidationError('Command name is required.');
    if (name.length > 64) throw new StaffTagValidationError('Command names can be at most 64 characters.');
    if (!/^[a-z0-9][a-z0-9._-]*$/.test(name)) {
      throw new StaffTagValidationError('Command names may only use letters, numbers, dots, underscores, and dashes.');
    }
    if (reservedCommandNames.has(name)) throw new StaffTagValidationError(`Command name '${name}' is reserved by Jasper.`);

    return name;
  }

  public async findTagByName(guildId: string, name: string) {
    const normalized = this.normalizeName(name);
    const rows = await this.database
      .select()
      .from(staffTags)
      .where(and(eq(staffTags.guildId, guildId), eq(staffTags.name, normalized)))
      .limit(1);

    return rows[0] ?? null;
  }

  public async listTags(guildId: string) {
    return this.database.select().from(staffTags).where(eq(staffTags.guildId, guildId)).orderBy(asc(staffTags.name));
  }

  public async createTag(input: CreateStaffTagInput) {
    await this.ensureGuild(input.guildId);

    const name = this.normalizeName(input.name);
    const existing = await this.findTagByName(input.guildId, name);
    if (existing) throw new StaffTagDuplicateNameError(name);
    const messageData = normalizeMessageDataInput(input.messageData);

    const rows = await this.database
      .insert(staffTags)
      .values({
        guildId: input.guildId,
        name,
        title: normalizeNullableText(input.title, 256),
        content: normalizeContentInput(input.content, messageData),
        footer: normalizeNullableText(input.footer, 2_048),
        imageUrl: normalizeNullableUrl(input.imageUrl),
        messageData,
        createdBy: input.userId,
        updatedBy: input.userId
      })
      .returning();

    return rows[0];
  }

  public async updateTag(guildId: string, currentName: string, input: UpdateStaffTagInput) {
    const existing = await this.findTagByName(guildId, currentName);
    if (!existing) return null;

    const nextName = input.name ? this.normalizeName(input.name) : existing.name;
    if (nextName !== existing.name) {
      const duplicate = await this.findTagByName(guildId, nextName);
      if (duplicate) throw new StaffTagDuplicateNameError(nextName);
    }
    const nextMessageData = input.messageData === undefined ? existing.messageData : normalizeMessageDataInput(input.messageData);

    const rows = await this.database
      .update(staffTags)
      .set({
        name: nextName,
        title: input.title === undefined ? existing.title : normalizeNullableText(input.title, 256),
        content:
          input.content === undefined
            ? input.messageData === undefined
              ? existing.content
              : normalizeContentInput(undefined, nextMessageData)
            : normalizeRequiredText(input.content, 'Command content', 2_000),
        footer: input.footer === undefined ? existing.footer : normalizeNullableText(input.footer, 2_048),
        imageUrl: input.imageUrl === undefined ? existing.imageUrl : normalizeNullableUrl(input.imageUrl),
        messageData: nextMessageData,
        updatedBy: input.userId,
        updatedAt: new Date()
      })
      .where(eq(staffTags.id, existing.id))
      .returning();

    return rows[0] ?? null;
  }

  public async deleteTag(guildId: string, name: string) {
    const existing = await this.findTagByName(guildId, name);
    if (!existing) return null;

    await this.database.delete(staffTags).where(eq(staffTags.id, existing.id));
    return existing;
  }

  public async markUsed(tag: StaffTag) {
    const rows = await this.database
      .update(staffTags)
      .set({ uses: sql`${staffTags.uses} + 1`, lastUsedAt: new Date(), updatedAt: new Date() })
      .where(eq(staffTags.id, tag.id))
      .returning();

    return rows[0] ?? tag;
  }

  public toEditableMessageData(tag: StaffTag) {
    return createEditableSupportTagMessageData(tag);
  }

  private async ensureGuild(guildId: string) {
    await this.database.insert(guilds).values({ id: guildId }).onConflictDoNothing();
  }
}

function normalizeNullableText(value: string | null | undefined, maxLength: number) {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLength);
}

function normalizeRequiredText(value: string, label: string, maxLength: number) {
  const trimmed = value.trim();
  if (!trimmed) throw new StaffTagValidationError(`${label} is required.`);
  if (trimmed.length > maxLength) throw new StaffTagValidationError(`${label} can be at most ${maxLength} characters.`);
  return trimmed;
}

function normalizeContentInput(content: string | undefined, messageData: SupportTagMessageData | null) {
  if (content !== undefined) return normalizeRequiredText(content, 'Command content', 2_000);
  if (messageData) return summarizeSupportTagMessageData(messageData);
  throw new StaffTagValidationError('Command content is required.');
}

function normalizeMessageDataInput(messageData: SupportTagMessageData | null | undefined) {
  if (messageData === undefined || messageData === null) return null;

  try {
    return normalizeSupportTagMessageData(messageData);
  } catch (error) {
    throw new StaffTagValidationError(error instanceof Error ? error.message : 'Message data is invalid.');
  }
}

function normalizeNullableUrl(value: string | null | undefined) {
  const trimmed = normalizeNullableText(value, 1_024);
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error('Unsupported protocol.');
    return parsed.toString();
  } catch {
    throw new StaffTagValidationError('Image URL must be a valid http or https URL.');
  }
}
