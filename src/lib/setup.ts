// Unless explicitly defined, set NODE_ENV as development:
process.env.NODE_ENV ??= 'development';

import { ApplicationCommandRegistries, RegisterBehavior } from '@sapphire/framework';
import '@sapphire/plugin-api/register';
import '@sapphire/plugin-editable-commands/register';
import '@sapphire/plugin-logger/register';
import '@sapphire/plugin-subcommands/register';
import { setup, type ArrayString, type IntegerString, type NumberString } from '@skyra/env-utilities';
import * as colorette from 'colorette';
import { join } from 'path';
import { inspect } from 'util';
import { srcDir } from './constants';

// Read env var
setup({ path: join(srcDir, '.env') });

const bulkOverwriteCommands = process.env.APPLICATION_COMMAND_BULK_OVERWRITE
	? process.env.APPLICATION_COMMAND_BULK_OVERWRITE === 'true'
	: process.env.NODE_ENV !== 'production';

ApplicationCommandRegistries.setDefaultBehaviorWhenNotIdentical(bulkOverwriteCommands ? RegisterBehavior.BulkOverwrite : RegisterBehavior.Overwrite);

// Set default inspection depth
inspect.defaultOptions.depth = 1;

// Enable colorette
colorette.createColors({ useColor: true });

declare module '@skyra/env-utilities' {
	interface Env {
		APPLICATION_COMMAND_BULK_OVERWRITE?: string;
		DATABASE_URL: string;
		DISCORD_TOKEN?: string;
		DASHBOARD_API_TOKEN?: string;
		API_BASE_URL?: string;
		API_PORT?: IntegerString;
		GEMINI_API_KEY?: string;
		LOG_DIR?: string;
		LOG_RETENTION_DAYS?: IntegerString;
		OWNERS: ArrayString;
		SENTRY_DSN?: string;
		SENTRY_ENVIRONMENT?: string;
		SENTRY_RELEASE?: string;
		SENTRY_TRACES_SAMPLE_RATE?: NumberString;
		VIRUSTOTAL_API_KEY?: string;
	}
}
