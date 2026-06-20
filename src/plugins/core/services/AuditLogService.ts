import { and, desc, eq } from 'drizzle-orm';
import type { JasperDatabase } from '../../../lib/database';
import { guilds } from '../../guild-config/database/schema';
import { auditLogEntries } from '../database/schema';

export interface AuditLogInput {
	guildId?: string | null;
	actorId?: string | null;
	action: string;
	targetType?: string | null;
	targetId?: string | null;
	metadata?: Record<string, unknown>;
}

export interface AuditLogListOptions {
	guildId?: string | null;
	actorId?: string | null;
	action?: string | null;
	limit?: number;
}

export class AuditLogService {
	public constructor(private readonly database: JasperDatabase) {}

	public async record(input: AuditLogInput) {
		const guildId = normalizeSnowflake(input.guildId);
		if (guildId) await this.database.insert(guilds).values({ id: guildId }).onConflictDoNothing();

		const [entry] = await this.database
			.insert(auditLogEntries)
			.values({
				guildId,
				actorId: normalizeSnowflake(input.actorId),
				action: input.action.trim().slice(0, 128),
				targetType: normalizeOptionalText(input.targetType, 64),
				targetId: normalizeOptionalText(input.targetId, 128),
				metadata: sanitizeMetadata(input.metadata)
			})
			.returning();

		return entry;
	}

	public async listRecent(options: AuditLogListOptions = {}) {
		const filters = [
			options.guildId ? eq(auditLogEntries.guildId, options.guildId) : undefined,
			options.actorId ? eq(auditLogEntries.actorId, options.actorId) : undefined,
			options.action ? eq(auditLogEntries.action, options.action) : undefined
		];

		return this.database
			.select()
			.from(auditLogEntries)
			.where(and(...filters))
			.orderBy(desc(auditLogEntries.createdAt))
			.limit(Math.min(Math.max(options.limit ?? 10, 1), 25));
	}
}

function normalizeSnowflake(value: string | null | undefined) {
	return value && /^\d{1,20}$/.test(value) ? value : null;
}

function normalizeOptionalText(value: string | null | undefined, maxLength: number) {
	const normalized = value?.trim();
	return normalized ? normalized.slice(0, maxLength) : null;
}

function sanitizeMetadata(value: Record<string, unknown> | undefined) {
	if (!value) return {};

	try {
		return JSON.parse(JSON.stringify(value)) as Record<string, unknown>;
	} catch {
		return { serializationFailed: true };
	}
}
