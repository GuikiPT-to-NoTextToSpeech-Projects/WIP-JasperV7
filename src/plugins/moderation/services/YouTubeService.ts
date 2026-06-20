import type { SapphireClient } from '@sapphire/framework';
import { ChannelType } from 'discord.js';
import { fetchTextWithLimit } from '../../../lib/http/fetchGuards';
import type { GuildYouTubeSettings } from '../database/schema';
import type { GuildYouTubeSettingsService } from './GuildYouTubeSettingsService';

const checkIntervalMs = 5 * 60_000;
const allowedYouTubeHosts = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com']);

export interface YouTubeChannelMetadata {
	subscriberCount: string | null;
	channelName: string | null;
	channelAvatarUrl: string | null;
}

export class YouTubeService {
	private timer: NodeJS.Timeout | null = null;

	public constructor(
		private readonly client: SapphireClient,
		private readonly settings: GuildYouTubeSettingsService
	) {}

	public start() {
		if (this.timer) return;
		this.timer = setInterval(() => void this.checkAllGuildsForUpdates(), checkIntervalMs);
		void this.checkAllGuildsForUpdates();
	}

	public stop() {
		if (!this.timer) return;
		clearInterval(this.timer);
		this.timer = null;
	}

	public async forceUpdate(guildId: string) {
		return this.updateSubscriberCount(guildId);
	}

	public async getTrackingStatus(guildId: string) {
		const settings = await this.settings.getSettings(guildId);
		const lastUpdated = settings?.lastTimeUpdated ?? undefined;
		const nextUpdate = lastUpdated ? new Date(lastUpdated.getTime() + settings.updateIntervalMinutes * 60_000) : undefined;

		return { isEnabled: settings?.enabled ?? false, isTracking: this.timer !== null, settings, lastUpdated, nextUpdate };
	}

	public static formatChannelName(subCount: string) {
		return `Sub Count: ${subCount}`;
	}

	public static isValidYouTubeChannelUrl(url: string) {
		try {
			const parsed = new URL(url);
			return allowedYouTubeHosts.has(parsed.hostname.toLowerCase()) && /^\/(?:@|channel\/|c\/|user\/)/.test(parsed.pathname);
		} catch {
			return false;
		}
	}

	public static async fetchChannelMetadata(channelUrl: string): Promise<YouTubeChannelMetadata | null> {
		const html = await fetchYouTubeHtml(channelUrl);
		if (!html) return null;

		const subscriberCount =
			html.match(/"subscriberCountText".*?"simpleText":"([^"]+)"/)?.[1] ??
			html.match(/"subscriberCountText".*?"runs":\[{"text":"([^"]+)"/)?.[1] ??
			html.match(/(\d+(?:\.\d+)?[KMB]?) subscribers/i)?.[1] ??
			null;

		return {
			subscriberCount,
			channelName: html.match(/<meta property="og:title" content="([^"]+)"/i)?.[1] ?? null,
			channelAvatarUrl: html.match(/<meta property="og:image" content="([^"]+)"/i)?.[1] ?? null
		};
	}

	private async checkAllGuildsForUpdates() {
		const allSettings = await this.settings.getAllEnabledSettings();
		const now = Date.now();

		for (const settings of allSettings) {
			if (!settings.lastTimeUpdated || now - settings.lastTimeUpdated.getTime() >= settings.updateIntervalMinutes * 60_000) {
				await this.updateSubscriberCount(settings.guildId).catch((error) => this.client.logger.warn('[YouTube] Update failed', error));
			}
		}
	}

	private async updateSubscriberCount(guildId: string) {
		const settings = await this.settings.getSettings(guildId);
		if (!settings?.enabled || !settings.youtubeChannelUrl || !settings.discordChannelId)
			return { success: false, message: 'YouTube tracking is not configured.' };

		const metadata = await YouTubeService.fetchChannelMetadata(settings.youtubeChannelUrl);
		if (!metadata?.subscriberCount) return { success: false, message: 'Could not fetch subscriber count.' };

		const channel = await this.client.channels.fetch(settings.discordChannelId).catch(() => null);
		if (!channel || (channel.type !== ChannelType.GuildText && channel.type !== ChannelType.GuildVoice))
			return { success: false, message: 'Configured Discord channel is unavailable.' };

		const name = YouTubeService.formatChannelName(metadata.subscriberCount);
		if ('setName' in channel && typeof channel.setName === 'function') await channel.setName(name, 'YouTube subscriber count update.');

		await this.settings.updateSubCountWithTimestamp(
			guildId,
			metadata.subscriberCount,
			new Date(),
			metadata.channelName,
			metadata.channelAvatarUrl
		);
		return {
			success: true,
			message: `Updated channel name to ${name}.`,
			currentCount: parseSubscriberCount(metadata.subscriberCount),
			settings: settings as GuildYouTubeSettings
		};
	}
}

async function fetchYouTubeHtml(channelUrl: string) {
	try {
		const { text } = await fetchTextWithLimit(channelUrl, { maxBytes: 2 * 1024 * 1024, timeoutMs: 15_000 });
		return text;
	} catch {
		return null;
	}
}

function parseSubscriberCount(value: string) {
	const normalized = value.replace(/,/g, '').match(/([\d.]+)\s*([KMB])?/i);
	if (!normalized) return undefined;

	const base = Number(normalized[1]);
	const multiplier =
		normalized[2]?.toUpperCase() === 'K'
			? 1_000
			: normalized[2]?.toUpperCase() === 'M'
				? 1_000_000
				: normalized[2]?.toUpperCase() === 'B'
					? 1_000_000_000
					: 1;
	return Math.round(base * multiplier);
}
