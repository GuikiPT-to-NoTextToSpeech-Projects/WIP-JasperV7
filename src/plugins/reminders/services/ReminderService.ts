import { randomUUID } from 'crypto';
import { and, asc, eq, isNull, lte } from 'drizzle-orm';
import type { SapphireClient } from '@sapphire/framework';
import { ChannelType } from 'discord.js';
import type { JasperDatabase } from '../../../lib/database';
import { componentsV2Send } from '../../core/utils/componentsV2';
import { reminders } from '../database/schema';

const checkIntervalMs = 60_000;
const batchSize = 50;
const staleFailureMs = 60 * 60 * 1000;

export interface CreateReminderInput {
	userId: string;
	guildId: string | null;
	channelId: string;
	message: string;
	remindAt: Date;
}

export interface UpdateReminderInput {
	message?: string;
	remindAt?: Date;
}

export class ReminderService {
	private checkTimer: NodeJS.Timeout | null = null;
	private processing = false;

	public constructor(
		private readonly database: JasperDatabase,
		private readonly client: SapphireClient
	) {}

	public start(intervalMs = checkIntervalMs) {
		if (this.checkTimer) return;

		this.checkTimer = setInterval(() => void this.processDueReminders(), intervalMs);
		void this.processDueReminders();
	}

	public stop() {
		if (!this.checkTimer) return;

		clearInterval(this.checkTimer);
		this.checkTimer = null;
	}

	public async createReminder(input: CreateReminderInput) {
		const uuid = await this.createUniqueUuid();
		const rows = await this.database
			.insert(reminders)
			.values({ ...input, uuid })
			.returning();
		return rows[0];
	}

	public async getUserReminder(userId: string, uuid: string) {
		const rows = await this.database
			.select()
			.from(reminders)
			.where(and(eq(reminders.userId, userId), eq(reminders.uuid, uuid), isNull(reminders.deliveredAt)))
			.limit(1);

		return rows[0] ?? null;
	}

	public async listActiveReminders(userId: string, guildId: string | null, limit = 10) {
		const filter = guildId
			? and(eq(reminders.userId, userId), eq(reminders.guildId, guildId), isNull(reminders.deliveredAt))
			: and(eq(reminders.userId, userId), isNull(reminders.deliveredAt));

		return this.database.select().from(reminders).where(filter).orderBy(asc(reminders.remindAt)).limit(limit);
	}

	public async updateReminder(userId: string, uuid: string, input: UpdateReminderInput) {
		const existing = await this.getUserReminder(userId, uuid);
		if (!existing) return null;

		const rows = await this.database
			.update(reminders)
			.set({ ...input, updatedAt: new Date() })
			.where(eq(reminders.id, existing.id))
			.returning();

		return rows[0] ?? null;
	}

	public async deleteReminder(userId: string, uuid: string) {
		const existing = await this.getUserReminder(userId, uuid);
		if (!existing) return null;

		await this.database.delete(reminders).where(eq(reminders.id, existing.id));
		return existing;
	}

	public async listDueReminders(limit = 25) {
		return this.database
			.select()
			.from(reminders)
			.where(and(isNull(reminders.deliveredAt), lte(reminders.remindAt, new Date())))
			.orderBy(asc(reminders.remindAt))
			.limit(limit);
	}

	public async markDelivered(id: number) {
		const rows = await this.database
			.update(reminders)
			.set({ deliveredAt: new Date(), updatedAt: new Date() })
			.where(eq(reminders.id, id))
			.returning();
		return rows[0];
	}

	public async processDueReminders() {
		if (this.processing) return;

		this.processing = true;
		try {
			const dueReminders = await this.listDueReminders(batchSize);

			for (const reminder of dueReminders) {
				try {
					await this.deliverReminder(reminder);
					await this.markDelivered(reminder.id);
				} catch (error) {
					this.client.logger.error(`Failed to deliver reminder ${reminder.uuid}`, error);

					if (Date.now() - reminder.remindAt.getTime() > staleFailureMs) {
						await this.markDelivered(reminder.id);
					}
				}
			}
		} finally {
			this.processing = false;
		}
	}

	private async deliverReminder(reminder: typeof reminders.$inferSelect) {
		const payload = componentsV2Send({
			title: 'Reminder',
			description: `<@${reminder.userId}>\n\nYou asked me to remind you about:\n> ${reminder.message}`,
			lines: [`${reminder.uuid} - created <t:${Math.floor(reminder.createdAt.getTime() / 1000)}:R>`],
			allowedUserId: reminder.userId
		});

		const user = await this.client.users.fetch(reminder.userId).catch(() => null);
		if (user) {
			try {
				await user.send(payload);
				return;
			} catch (error) {
				this.client.logger.debug(`Failed to deliver reminder ${reminder.uuid} by DM`, error);
			}
		}

		const channel = await this.client.channels.fetch(reminder.channelId).catch(() => null);
		if (
			!channel ||
			(channel.type !== ChannelType.GuildText && channel.type !== ChannelType.GuildAnnouncement && channel.type !== ChannelType.DM)
		) {
			throw new Error(`Reminder channel ${reminder.channelId} is not sendable.`);
		}

		await channel.send(payload);
	}

	private async createUniqueUuid() {
		for (let attempt = 0; attempt < 5; attempt += 1) {
			const uuid = randomUUID().replaceAll('-', '').slice(0, 8);
			const existing = await this.database.select({ id: reminders.id }).from(reminders).where(eq(reminders.uuid, uuid)).limit(1);
			if (!existing[0]) return uuid;
		}

		throw new Error('Unable to generate a unique reminder id.');
	}
}
