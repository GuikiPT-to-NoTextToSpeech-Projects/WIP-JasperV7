import { Duration } from '@sapphire/time-utilities';

const minReminderMs = 60_000;
const maxReminderMs = 365 * 24 * 60 * 60 * 1000;

export interface ParsedReminderTime {
	input: string;
	milliseconds: number;
	remindAt: Date;
}

export function parseReminderTime(input: string): ParsedReminderTime | null {
	const trimmed = input.trim();
	if (!trimmed) return null;

	const duration = new Duration(trimmed);
	const milliseconds = duration.offset;
	if (!Number.isFinite(milliseconds) || milliseconds < minReminderMs || milliseconds > maxReminderMs) return null;

	return {
		input: trimmed,
		milliseconds,
		remindAt: new Date(Date.now() + milliseconds)
	};
}

export function getReminderTimeValidationMessage(input: string) {
	const trimmed = input.trim();
	if (!trimmed) return 'Please provide a reminder time.';

	const duration = new Duration(trimmed);
	const milliseconds = duration.offset;
	if (!Number.isFinite(milliseconds) || milliseconds <= 0) return `Invalid reminder time: \`${trimmed}\`.`;
	if (milliseconds < minReminderMs) return 'Reminder duration must be at least 1 minute.';
	if (milliseconds > maxReminderMs) return 'Reminder duration cannot exceed 1 year.';
	return null;
}

export function parseTimeAndMessage(input: string): { time: ParsedReminderTime; message: string } | null {
	const trimmed = input.trim();
	if (!trimmed) return null;

	const toSplit = trimmed.split(/\s+to\s+/i);
	if (toSplit.length >= 2 && toSplit[0]) {
		const time = parseReminderTime(toSplit[0]);
		const message = toSplit.slice(1).join(' to ').trim();
		if (time && message.length > 0) return { time, message };
	}

	const words = trimmed.split(/\s+/);
	for (let index = 1; index < words.length; index += 1) {
		const time = parseReminderTime(words.slice(0, index).join(' '));
		const message = words.slice(index).join(' ').trim();
		if (time && message.length > 0) return { time, message };
	}

	return null;
}
