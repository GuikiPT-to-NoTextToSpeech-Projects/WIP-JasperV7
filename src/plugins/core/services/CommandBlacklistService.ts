import { and, asc, eq, inArray } from 'drizzle-orm';
import type { JasperDatabase } from '../../../lib/database';
import { guilds } from '../../guild-config/database/schema';
import { commandBlacklist, type CommandBlacklist } from '../database/schema';

export interface CommandBlacklistInput {
	guildId: string;
	userId: string;
	commandName: string;
	reason?: string | null;
	blacklistedBy: string;
}

export class CommandBlacklistValidationError extends Error {
	public constructor(message: string) {
		super(message);
		this.name = 'CommandBlacklistValidationError';
	}
}

export class CommandBlacklistService {
	public constructor(private readonly database: JasperDatabase) {}

	public async add(input: CommandBlacklistInput) {
		await this.ensureGuild(input.guildId);

		const commandName = normalizeCommandName(input.commandName);
		const [entry] = await this.database
			.insert(commandBlacklist)
			.values({
				guildId: input.guildId,
				userId: input.userId,
				commandName,
				reason: normalizeReason(input.reason),
				blacklistedBy: input.blacklistedBy
			})
			.onConflictDoUpdate({
				target: [commandBlacklist.guildId, commandBlacklist.userId, commandBlacklist.commandName],
				set: {
					reason: normalizeReason(input.reason),
					blacklistedBy: input.blacklistedBy,
					updatedAt: new Date()
				}
			})
			.returning();

		return entry;
	}

	public async remove(guildId: string, userId: string, commandName: string) {
		const deleted = await this.database
			.delete(commandBlacklist)
			.where(
				and(
					eq(commandBlacklist.guildId, guildId),
					eq(commandBlacklist.userId, userId),
					eq(commandBlacklist.commandName, normalizeCommandName(commandName))
				)
			)
			.returning({ id: commandBlacklist.id });

		return deleted.length > 0;
	}

	public async findMatch(guildId: string, userId: string, commandName: string) {
		const normalized = normalizeCommandName(commandName);
		const entries = await this.database
			.select()
			.from(commandBlacklist)
			.where(
				and(
					eq(commandBlacklist.guildId, guildId),
					eq(commandBlacklist.userId, userId),
					inArray(commandBlacklist.commandName, [normalized, '*'])
				)
			)
			.limit(1);

		return entries.find((entry) => entry.commandName === normalized) ?? entries.find((entry) => entry.commandName === '*') ?? null;
	}

	public async list(guildId: string, options: { userId?: string | null; commandName?: string | null } = {}) {
		const filters = [eq(commandBlacklist.guildId, guildId)];
		if (options.userId) filters.push(eq(commandBlacklist.userId, options.userId));
		if (options.commandName) filters.push(eq(commandBlacklist.commandName, normalizeCommandName(options.commandName)));

		return this.database
			.select()
			.from(commandBlacklist)
			.where(and(...filters))
			.orderBy(asc(commandBlacklist.userId), asc(commandBlacklist.commandName))
			.limit(25);
	}

	private async ensureGuild(guildId: string) {
		await this.database.insert(guilds).values({ id: guildId }).onConflictDoNothing();
	}
}

export function normalizeCommandName(commandName: string) {
	const normalized = commandName.trim().toLowerCase().replace(/^\/+/, '');
	if (normalized === '*' || normalized === 'all') return '*';

	const [name = ''] = normalized.split(/\s+/);
	if (!name) throw new CommandBlacklistValidationError('Command name is required.');
	if (!/^[a-z0-9][a-z0-9_-]{0,127}$/.test(name)) {
		throw new CommandBlacklistValidationError('Command names may only use lowercase letters, numbers, underscores, and dashes.');
	}

	return name;
}

function normalizeReason(reason: string | null | undefined) {
	const normalized = reason?.trim();
	return normalized ? normalized : null;
}

export function renderCommandBlacklistEntry(entry: CommandBlacklist) {
	const commandName = entry.commandName === '*' ? 'all commands' : `/${entry.commandName}`;
	const reason = entry.reason ? ` - ${entry.reason}` : '';
	return `<@${entry.userId}>: ${commandName}${reason}`;
}
