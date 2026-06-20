import type { StaffTag } from '../database/schema';
import { normalizeSupportTagMessageData, type SupportTagMessageData } from '../../support/lib/supportTagMessages';

export interface DashboardStaffTagInput {
  name?: string;
  title?: string | null;
  content?: string;
  footer?: string | null;
  imageUrl?: string | null;
  messageData?: SupportTagMessageData | null;
}

export function serializeDashboardStaffTag(tag: StaffTag, messageData: SupportTagMessageData) {
  return {
    id: tag.id,
    guildId: tag.guildId,
    name: tag.name,
    title: tag.title,
    content: tag.content,
    footer: tag.footer,
    imageUrl: tag.imageUrl,
    messageData,
    uses: tag.uses,
    lastUsedAt: tag.lastUsedAt?.toISOString() ?? null,
    createdBy: tag.createdBy,
    updatedBy: tag.updatedBy,
    createdAt: tag.createdAt.toISOString(),
    updatedAt: tag.updatedAt.toISOString()
  };
}

export function validateDashboardStaffTagCreate(
  body: unknown
): { ok: true; value: DashboardStaffTagInput & { name: string } } | { ok: false; error: string } {
  const base = validateDashboardStaffTagInput(body, { requireName: true });
  if (!base.ok) return base;
  if (!base.value.messageData && !base.value.content) return { ok: false, error: 'Command content is required.' };
  return { ok: true, value: base.value as DashboardStaffTagInput & { name: string } };
}

export function validateDashboardStaffTagUpdate(body: unknown): { ok: true; value: DashboardStaffTagInput } | { ok: false; error: string } {
  const base = validateDashboardStaffTagInput(body, { requireName: false });
  if (!base.ok) return base;
  if (Object.keys(base.value).length === 0) return { ok: false, error: 'No supported command fields were provided.' };
  return base;
}

function validateDashboardStaffTagInput(
  body: unknown,
  options: { requireName: boolean }
): { ok: true; value: DashboardStaffTagInput } | { ok: false; error: string } {
  if (!isRecord(body)) return { ok: false, error: 'Expected a JSON object.' };

  const value: DashboardStaffTagInput = {};
  if ('name' in body || options.requireName) {
    if (typeof body.name !== 'string') return { ok: false, error: 'Command name is required.' };
    value.name = body.name;
  }

  try {
    if ('title' in body) value.title = nullableString(body.title, 'Title', 256);
    if ('footer' in body) value.footer = nullableString(body.footer, 'Footer', 2_048);
    if ('imageUrl' in body) value.imageUrl = nullableString(body.imageUrl, 'Image URL', 1_024);
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'Command input is invalid.' };
  }

  if ('content' in body) {
    if (typeof body.content !== 'string') return { ok: false, error: 'Content must be a string.' };
    value.content = body.content;
  }

  if ('messageData' in body) {
    if (body.messageData === null) {
      value.messageData = null;
    } else {
      try {
        value.messageData = normalizeSupportTagMessageData(body.messageData);
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : 'Message data is invalid.' };
      }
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
