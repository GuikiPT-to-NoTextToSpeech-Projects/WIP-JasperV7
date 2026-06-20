import { container } from '@sapphire/framework';
import { captureException, flush, init, rewriteFramesIntegration, setContext, type CaptureContext, type NodeOptions } from '@sentry/node';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { fileURLToPath } from 'url';

export interface JasperSentryOptions {
	appName?: string;
	appVersion?: string;
	options?: Omit<NodeOptions, 'dsn'>;
	root?: string | URL;
}

let initialized = false;

export function isSentryInitialized() {
	return initialized;
}

export function initializeSentry(options: JasperSentryOptions = {}) {
	if (initialized) return true;

	const dsn = process.env.SENTRY_DSN;
	if (!dsn) return false;

	const appContext = getAppContext(options);
	const root = getRoot(options.root);
	const configuredIntegrations = options.options?.integrations;

	try {
		init({
			...options.options,
			dsn,
			environment: options.options?.environment ?? process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV,
			release: options.options?.release ?? process.env.SENTRY_RELEASE ?? appContext?.version,
			tracesSampleRate: options.options?.tracesSampleRate ?? parseSampleRate(process.env.SENTRY_TRACES_SAMPLE_RATE),
			integrations: (defaultIntegrations) => {
				const integrations =
					typeof configuredIntegrations === 'function'
						? configuredIntegrations(defaultIntegrations)
						: (configuredIntegrations ?? defaultIntegrations);
				const rewriteFrames = rewriteFramesIntegration({ root });

				return [...integrations.filter((integration) => integration.name !== rewriteFrames.name), rewriteFrames];
			}
		});
	} catch (error) {
		throw new Error(`Failed to initialize Sentry: ${error instanceof Error ? error.message : String(error)}`);
	}

	if (appContext) setContext('app', appContext);

	initialized = true;
	container.logger?.info('Sentry enabled.');
	return true;
}

export function captureSentryException(error: unknown, context?: CaptureContext) {
	if (!initialized) return null;
	return captureException(error, context);
}

export function flushSentry(timeout = 2_000) {
	return initialized ? flush(timeout) : Promise.resolve(true);
}

function getRoot(root: string | URL | undefined) {
	if (!root) return process.cwd();
	return typeof root === 'string' ? root : fileURLToPath(root);
}

function getAppContext(options: JasperSentryOptions) {
	if (options.appName && options.appVersion) {
		return { name: options.appName, version: options.appVersion };
	}

	try {
		const packageJson = JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf8')) as { name?: string; version?: string };
		if (!packageJson.name || !packageJson.version) return null;
		return { name: options.appName ?? packageJson.name, version: options.appVersion ?? packageJson.version };
	} catch {
		return null;
	}
}

function parseSampleRate(value: string | undefined) {
	if (!value) return undefined;

	const parsed = Number.parseFloat(value);
	if (!Number.isFinite(parsed)) return undefined;

	return Math.min(1, Math.max(0, parsed));
}
