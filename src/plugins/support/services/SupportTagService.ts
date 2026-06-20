import { and, asc, eq, sql } from 'drizzle-orm';
import type { JasperDatabase } from '../../../lib/database';
import { guilds } from '../../guild-config/database/schema';
import { supportTags, type SupportTag } from '../database/schema';
import { normalizeSupportTagMessageData, summarizeSupportTagMessageData, type SupportTagMessageData } from '../lib/supportTagMessages';

export interface CreateSupportTagInput {
	guildId: string;
	name: string;
	title?: string | null;
	content?: string;
	footer?: string | null;
	imageUrl?: string | null;
	messageData?: SupportTagMessageData | null;
	userId: string;
}

export interface UpdateSupportTagInput {
	name?: string;
	title?: string | null;
	content?: string;
	footer?: string | null;
	imageUrl?: string | null;
	messageData?: SupportTagMessageData | null;
	userId: string;
}

export interface ImportSupportTagInput {
	name: string;
	title?: string | null;
	content?: string;
	footer?: string | null;
	imageUrl?: string | null;
	messageData?: SupportTagMessageData | null;
}

export interface ImportSupportTagSummary {
	created: number;
	updated: number;
	skipped: number;
}

export class SupportTagDuplicateNameError extends Error {
	public constructor(name: string) {
		super(`A support tag named '${name}' already exists.`);
		this.name = 'SupportTagDuplicateNameError';
	}
}

export class SupportTagValidationError extends Error {
	public constructor(message: string) {
		super(message);
		this.name = 'SupportTagValidationError';
	}
}

export class SupportTagService {
	public constructor(private readonly database: JasperDatabase) {}

	public normalizeName(input: string) {
		const name = input.trim().toLowerCase().replace(/\s+/g, '-');
		if (!name) throw new SupportTagValidationError('Tag name is required.');
		if (name.length > 64) throw new SupportTagValidationError('Tag names can be at most 64 characters.');
		if (!/^[a-z0-9][a-z0-9._-]*$/.test(name)) {
			throw new SupportTagValidationError('Tag names may only use letters, numbers, dots, underscores, and dashes.');
		}

		return name;
	}

	public async findTagByName(guildId: string, name: string) {
		const normalized = this.normalizeName(name);
		const rows = await this.database
			.select()
			.from(supportTags)
			.where(and(eq(supportTags.guildId, guildId), eq(supportTags.name, normalized)))
			.limit(1);

		return rows[0] ?? null;
	}

	public async listTags(guildId: string) {
		return this.database.select().from(supportTags).where(eq(supportTags.guildId, guildId)).orderBy(asc(supportTags.name));
	}

	public async createTag(input: CreateSupportTagInput) {
		await this.ensureGuild(input.guildId);

		const name = this.normalizeName(input.name);
		const existing = await this.findTagByName(input.guildId, name);
		if (existing) throw new SupportTagDuplicateNameError(name);
		const messageData = normalizeMessageDataInput(input.messageData);

		const rows = await this.database
			.insert(supportTags)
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

	public async updateTag(guildId: string, currentName: string, input: UpdateSupportTagInput) {
		const existing = await this.findTagByName(guildId, currentName);
		if (!existing) return null;

		const nextName = input.name ? this.normalizeName(input.name) : existing.name;
		if (nextName !== existing.name) {
			const duplicate = await this.findTagByName(guildId, nextName);
			if (duplicate) throw new SupportTagDuplicateNameError(nextName);
		}
		const nextMessageData = input.messageData === undefined ? existing.messageData : normalizeMessageDataInput(input.messageData);

		const rows = await this.database
			.update(supportTags)
			.set({
				name: nextName,
				title: input.title === undefined ? existing.title : normalizeNullableText(input.title, 256),
				content:
					input.content === undefined
						? input.messageData === undefined
							? existing.content
							: normalizeContentInput(undefined, nextMessageData)
						: normalizeRequiredText(input.content, 'Tag content', 2_000),
				footer: input.footer === undefined ? existing.footer : normalizeNullableText(input.footer, 2_048),
				imageUrl: input.imageUrl === undefined ? existing.imageUrl : normalizeNullableUrl(input.imageUrl),
				messageData: nextMessageData,
				updatedBy: input.userId,
				updatedAt: new Date()
			})
			.where(eq(supportTags.id, existing.id))
			.returning();

		return rows[0] ?? null;
	}

	public async deleteTag(guildId: string, name: string) {
		const existing = await this.findTagByName(guildId, name);
		if (!existing) return null;

		await this.database.delete(supportTags).where(eq(supportTags.id, existing.id));
		return existing;
	}

	public async markUsed(tag: SupportTag) {
		const rows = await this.database
			.update(supportTags)
			.set({ uses: sql`${supportTags.uses} + 1`, lastUsedAt: new Date(), updatedAt: new Date() })
			.where(eq(supportTags.id, tag.id))
			.returning();

		return rows[0] ?? tag;
	}

	public async importTags(
		guildId: string,
		entries: readonly ImportSupportTagInput[],
		overwrite: boolean,
		userId: string
	): Promise<ImportSupportTagSummary> {
		await this.ensureGuild(guildId);

		if (overwrite) await this.database.delete(supportTags).where(eq(supportTags.guildId, guildId));

		let created = 0;
		let updated = 0;
		let skipped = 0;

		for (const entry of entries) {
			try {
				const name = this.normalizeName(entry.name);
				const existing = await this.findTagByName(guildId, name);

				if (existing) {
					await this.updateTag(guildId, name, {
						title: entry.title ?? null,
						content: entry.content,
						footer: entry.footer ?? null,
						imageUrl: entry.imageUrl ?? null,
						messageData: entry.messageData ?? null,
						userId
					});
					updated += 1;
				} else {
					await this.createTag({
						guildId,
						name,
						title: entry.title ?? null,
						content: entry.content,
						footer: entry.footer ?? null,
						imageUrl: entry.imageUrl ?? null,
						messageData: entry.messageData ?? null,
						userId
					});
					created += 1;
				}
			} catch {
				skipped += 1;
			}
		}

		return { created, updated, skipped };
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
	if (!trimmed) throw new SupportTagValidationError(`${label} is required.`);
	if (trimmed.length > maxLength) throw new SupportTagValidationError(`${label} can be at most ${maxLength} characters.`);
	return trimmed;
}

function normalizeContentInput(content: string | undefined, messageData: SupportTagMessageData | null) {
	if (content !== undefined) return normalizeRequiredText(content, 'Tag content', 2_000);
	if (messageData) return summarizeSupportTagMessageData(messageData);
	throw new SupportTagValidationError('Tag content is required.');
}

function normalizeMessageDataInput(messageData: SupportTagMessageData | null | undefined) {
	if (messageData === undefined || messageData === null) return null;

	try {
		return normalizeSupportTagMessageData(messageData);
	} catch (error) {
		throw new SupportTagValidationError(error instanceof Error ? error.message : 'Message data is invalid.');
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
		throw new SupportTagValidationError('Image URL must be a valid http or https URL.');
	}
}
