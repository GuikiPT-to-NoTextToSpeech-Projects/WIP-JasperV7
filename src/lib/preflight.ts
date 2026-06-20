import { container, type SapphireClient } from '@sapphire/framework';
import { ensureDatabaseReady } from './database';

export interface PreflightReport {
	environment: string;
	databaseReady: boolean;
	required: Record<string, boolean>;
	optional: Record<string, boolean>;
	warnings: string[];
}

export async function runStartupPreflight(client: SapphireClient): Promise<PreflightReport> {
	const report = await createPreflightReport();

	client.logger.info(
		`Preflight: env=${report.environment}, database=${report.databaseReady ? 'ready' : 'unavailable'}, optional=${
			Object.entries(report.optional)
				.filter(([, enabled]) => enabled)
				.map(([key]) => key)
				.join(', ') || 'none'
		}`
	);

	for (const warning of report.warnings) client.logger.warn(`[Preflight] ${warning}`);
	return report;
}

export async function createPreflightReport(): Promise<PreflightReport> {
	const required = {
		DATABASE_URL: Boolean(process.env.DATABASE_URL),
		OWNERS: Boolean(process.env.OWNERS),
		DISCORD_TOKEN: Boolean(process.env.DISCORD_TOKEN)
	};
	const optional = {
		DASHBOARD_API_TOKEN: Boolean(process.env.DASHBOARD_API_TOKEN),
		SENTRY_DSN: Boolean(process.env.SENTRY_DSN),
		GEMINI_API_KEY: Boolean(process.env.GEMINI_API_KEY),
		VIRUSTOTAL_API_KEY: Boolean(process.env.VIRUSTOTAL_API_KEY),
		API_BASE_URL: Boolean(process.env.API_BASE_URL),
		LOG_DIR: Boolean(process.env.LOG_DIR)
	};
	const warnings = Object.entries(required)
		.filter(([, present]) => !present)
		.map(([key]) => `${key} is not set.`);

	let databaseReady = false;
	try {
		await ensureDatabaseReady(container.database);
		databaseReady = true;
	} catch {
		warnings.push('Database readiness check failed.');
	}

	if (process.env.NODE_ENV === 'production' && process.env.APPLICATION_COMMAND_BULK_OVERWRITE === 'true') {
		warnings.push('APPLICATION_COMMAND_BULK_OVERWRITE=true in production can remove commands not registered through Sapphire.');
	}

	return { environment: process.env.NODE_ENV ?? 'development', databaseReady, required, optional, warnings };
}
