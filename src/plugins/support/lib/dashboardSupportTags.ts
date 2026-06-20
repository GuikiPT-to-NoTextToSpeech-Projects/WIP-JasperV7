import type { SupportTag } from '../database/schema';
import { createEditableSupportTagMessageData, normalizeSupportTagMessageData, type SupportTagMessageData } from './supportTagMessages';

export interface DashboardSupportTagInput {
	name?: string;
	title?: string | null;
	content?: string;
	footer?: string | null;
	imageUrl?: string | null;
	messageData?: SupportTagMessageData | null;
}

export function serializeDashboardSupportTag(tag: SupportTag) {
	return {
		id: tag.id,
		guildId: tag.guildId,
		name: tag.name,
		title: tag.title,
		content: tag.content,
		footer: tag.footer,
		imageUrl: tag.imageUrl,
		messageData: createEditableSupportTagMessageData(tag),
		uses: tag.uses,
		lastUsedAt: tag.lastUsedAt?.toISOString() ?? null,
		createdBy: tag.createdBy,
		updatedBy: tag.updatedBy,
		createdAt: tag.createdAt.toISOString(),
		updatedAt: tag.updatedAt.toISOString()
	};
}

export function validateDashboardSupportTagCreate(
	body: unknown
): { ok: true; value: DashboardSupportTagInput & { name: string } } | { ok: false; error: string } {
	const base = validateDashboardSupportTagInput(body, { requireName: true, requireMessageData: true });
	if (!base.ok) return base;
	return { ok: true, value: base.value as DashboardSupportTagInput & { name: string } };
}

export function validateDashboardSupportTagUpdate(body: unknown): { ok: true; value: DashboardSupportTagInput } | { ok: false; error: string } {
	const base = validateDashboardSupportTagInput(body, { requireName: false, requireMessageData: false });
	if (!base.ok) return base;
	if (Object.keys(base.value).length === 0) return { ok: false, error: 'No supported tag fields were provided.' };
	return base;
}

function validateDashboardSupportTagInput(
	body: unknown,
	options: { requireName: boolean; requireMessageData: boolean }
): { ok: true; value: DashboardSupportTagInput } | { ok: false; error: string } {
	if (!isRecord(body)) return { ok: false, error: 'Expected a JSON object.' };

	const value: DashboardSupportTagInput = {};
	if ('name' in body || options.requireName) {
		if (typeof body.name !== 'string') return { ok: false, error: 'Tag name is required.' };
		value.name = body.name;
	}

	try {
		if ('title' in body) value.title = nullableString(body.title, 'Title', 256);
		if ('footer' in body) value.footer = nullableString(body.footer, 'Footer', 2_048);
		if ('imageUrl' in body) value.imageUrl = nullableString(body.imageUrl, 'Image URL', 1_024);
	} catch (error) {
		return { ok: false, error: error instanceof Error ? error.message : 'Tag input is invalid.' };
	}

	if ('content' in body) {
		if (typeof body.content !== 'string') return { ok: false, error: 'Content must be a string.' };
		value.content = body.content;
	}

	if ('messageData' in body || options.requireMessageData) {
		try {
			value.messageData = normalizeSupportTagMessageData(body.messageData);
		} catch (error) {
			return { ok: false, error: error instanceof Error ? error.message : 'Message data is invalid.' };
		}
	}

	return { ok: true, value };
}

function nullableString(value: unknown, label: string, maxLength: number) {
	if (value === null || value === undefined || value === '') return null;
	if (typeof value !== 'string') throw new Error(`${label} must be a string or null.`);
	return value.slice(0, maxLength);
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}
