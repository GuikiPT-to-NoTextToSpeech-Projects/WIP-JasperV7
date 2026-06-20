import { join } from 'path';
import { CorePlugin } from './core/plugin';
import { GuildConfigPlugin } from './guild-config/plugin';
import { ModerationPlugin } from './moderation/plugin';
import { OwnerPlugin } from './owner/plugin';
import { RemindersPlugin } from './reminders/plugin';
import { SentryPlugin } from './sentry/plugin';
import { StaffTagsPlugin } from './staff-tags/plugin';
import { StarEmbedderPlugin } from './star-embedder/plugin';
import { StickerSentinelPlugin } from './sticker-sentinel/plugin';
import { SupportPlugin } from './support/plugin';

const pluginRoot = __dirname;

export const jasperPlugins = [
	new CorePlugin(join(pluginRoot, 'core')),
	new SentryPlugin(join(pluginRoot, 'sentry')),
	new GuildConfigPlugin(join(pluginRoot, 'guild-config')),
	new StarEmbedderPlugin(join(pluginRoot, 'star-embedder')),
	new StickerSentinelPlugin(join(pluginRoot, 'sticker-sentinel')),
	new StaffTagsPlugin(join(pluginRoot, 'staff-tags')),
	new RemindersPlugin(join(pluginRoot, 'reminders')),
	new ModerationPlugin(join(pluginRoot, 'moderation')),
	new SupportPlugin(join(pluginRoot, 'support')),
	new OwnerPlugin(join(pluginRoot, 'owner'))
] as const;
