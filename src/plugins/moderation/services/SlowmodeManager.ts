import type { SapphireClient } from '@sapphire/framework';
import type { Channel, Message } from 'discord.js';
import type { GuildChannelSettingsService } from '../../guild-config/services/GuildChannelSettingsService';
import type { GuildSlowmodeSettingsService } from './GuildSlowmodeSettingsService';

interface SlowmodeConfig {
	enabled: boolean;
	messageThreshold: number;
	messageTimeWindow: number;
	cooldownDuration: number;
	resetTime: number;
	maxSlowmode: number;
	channels: string[];
}

interface ChannelActivityState {
	messageTimestamps: number[];
	lastSlowmodeUpdate: number;
	activeSlowmode: number;
	previousSlowmode: number | null;
	resetTimer: NodeJS.Timeout | null;
}

type SlowmodeCapableChannel = Channel & {
	rateLimitPerUser: number | null | undefined;
	setRateLimitPerUser(seconds: number, reason?: string): Promise<unknown>;
};

const minSlowmodeSeconds = 1;
const configCacheTtlMs = 30_000;

export class SlowmodeManager {
	private readonly channels = new Map<string, ChannelActivityState>();
	private readonly configCache = new Map<string, { config: SlowmodeConfig | null; expiresAt: number }>();

	public constructor(
		private readonly client: SapphireClient,
		private readonly settings: GuildSlowmodeSettingsService,
		private readonly channelSettings: GuildChannelSettingsService
	) {}

	public async handleMessage(message: Message) {
		if (!message.guildId || message.author.bot) return;

		const config = await this.loadConfig(message.guildId);
		if (!config?.enabled || !config.channels.includes(message.channelId)) return;
		if (!this.isSlowmodeCapable(message.channel)) return;

		const state = this.getChannelState(message.channelId);
		const now = Date.now();
		const cutoff = now - Math.max(config.messageTimeWindow, 1) * 1000;
		state.messageTimestamps = state.messageTimestamps.filter((timestamp) => timestamp > cutoff);
		state.messageTimestamps.push(now);

		if (state.messageTimestamps.length < Math.max(config.messageThreshold, 1)) return;

		const targetSlowmode = this.calculateSlowmodeSeconds(state.messageTimestamps.length, config);
		const currentSlowmode = message.channel.rateLimitPerUser ?? 0;
		const cooldownMs = Math.max(config.cooldownDuration, 1) * 1000;
		if (
			state.lastSlowmodeUpdate &&
			now - state.lastSlowmodeUpdate < cooldownMs &&
			targetSlowmode <= Math.max(state.activeSlowmode, currentSlowmode)
		)
			return;
		if (currentSlowmode >= targetSlowmode) {
			if (state.previousSlowmode !== null) this.scheduleReset(message.channelId, config.resetTime);
			return;
		}

		state.previousSlowmode ??= currentSlowmode;
		await message.channel.setRateLimitPerUser(
			targetSlowmode,
			`Automatic slowmode after ${state.messageTimestamps.length} messages in ${config.messageTimeWindow}s.`
		);
		state.activeSlowmode = targetSlowmode;
		state.lastSlowmodeUpdate = now;
		this.scheduleReset(message.channelId, config.resetTime);
	}

	public async handleSettingsUpdated(guildId: string) {
		this.configCache.delete(guildId);
		this.clearChannelStates();
	}

	public stop() {
		this.configCache.clear();
		this.clearChannelStates();
	}

	private async loadConfig(guildId: string): Promise<SlowmodeConfig | null> {
		const cached = this.configCache.get(guildId);
		if (cached && cached.expiresAt > Date.now()) return cached.config;

		const [settings, channels] = await Promise.all([
			this.settings.getSettings(guildId),
			this.channelSettings.listBucket(guildId, 'automaticSlowmodeChannels')
		]);
		if (!settings) {
			this.configCache.set(guildId, { config: null, expiresAt: Date.now() + configCacheTtlMs });
			return null;
		}

		const config = { ...settings, channels };
		this.configCache.set(guildId, { config, expiresAt: Date.now() + configCacheTtlMs });
		return config;
	}

	private calculateSlowmodeSeconds(messageCount: number, config: SlowmodeConfig) {
		const ratio = messageCount / Math.max(config.messageThreshold, 1);
		const scaled = minSlowmodeSeconds + Math.ceil(Math.max(0, ratio - 1) * 2);
		return Math.min(Math.max(minSlowmodeSeconds, scaled), Math.max(config.maxSlowmode, minSlowmodeSeconds));
	}

	private getChannelState(channelId: string) {
		let state = this.channels.get(channelId);
		if (!state) {
			state = { messageTimestamps: [], lastSlowmodeUpdate: 0, activeSlowmode: minSlowmodeSeconds, previousSlowmode: null, resetTimer: null };
			this.channels.set(channelId, state);
		}

		return state;
	}

	private scheduleReset(channelId: string, resetTime: number) {
		const state = this.getChannelState(channelId);
		if (state.resetTimer) clearTimeout(state.resetTimer);
		state.resetTimer = setTimeout(() => void this.resetSlowmode(channelId), Math.max(resetTime, 1) * 1000);
	}

	private async resetSlowmode(channelId: string) {
		const state = this.channels.get(channelId);
		if (!state) return;

		const channel = await this.client.channels.fetch(channelId).catch(() => null);
		if (channel && this.isSlowmodeCapable(channel) && (channel.rateLimitPerUser ?? 0) === state.activeSlowmode) {
			await channel.setRateLimitPerUser(state.previousSlowmode ?? 0, 'Automatic slowmode reset after inactivity.').catch(() => undefined);
		}

		this.channels.delete(channelId);
	}

	private clearChannelStates() {
		for (const state of this.channels.values()) {
			if (state.resetTimer) clearTimeout(state.resetTimer);
		}

		this.channels.clear();
	}

	private isSlowmodeCapable(channel: Channel): channel is SlowmodeCapableChannel {
		return typeof (channel as Partial<SlowmodeCapableChannel>).setRateLimitPerUser === 'function';
	}
}
