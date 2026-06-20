import { container, type SapphireClient } from '@sapphire/framework';
import type { JasperPlugin, JasperPluginContext, JasperPluginManifest } from './types';

export type PluginLifecycleState = 'registered' | 'initializing' | 'initialized' | 'starting' | 'started' | 'stopping' | 'stopped' | 'failed';

export interface PluginLifecycleStatus {
	id: string;
	name: string;
	state: PluginLifecycleState;
	lastTransitionAt: Date;
	lastDurationMs: number | null;
	lastError: string | null;
	initializedAt: Date | null;
	startedAt: Date | null;
	stoppedAt: Date | null;
}

export class PluginManager {
	private readonly plugins = new Map<string, JasperPlugin>();
	private readonly statuses = new Map<string, PluginLifecycleStatus>();

	public constructor(
		private readonly client: SapphireClient,
		plugins: readonly JasperPlugin[]
	) {
		for (const plugin of plugins) this.register(plugin);
		this.validateDependencyOrder();
	}

	public register(plugin: JasperPlugin) {
		const { id } = plugin.manifest;

		if (this.plugins.has(id)) {
			throw new Error(`Plugin '${id}' is already registered.`);
		}

		this.plugins.set(id, plugin);
		this.statuses.set(id, createInitialStatus(plugin.manifest));
	}

	public registerStorePaths() {
		for (const plugin of this.plugins.values()) {
			this.client.stores.registerPath(plugin.rootPath);
		}
	}

	public async initializeAll() {
		const context = this.createContext();

		for (const plugin of this.plugins.values()) {
			await this.runLifecycleStep(plugin, 'initializing', 'initialized', async () => {
				await plugin.registerContainer?.(context);
				await plugin.initialize?.(context);
			});
		}
	}

	public async startAll() {
		const context = this.createContext();

		for (const plugin of this.plugins.values()) {
			await this.runLifecycleStep(plugin, 'starting', 'started', async () => {
				await plugin.start?.(context);
			});
		}
	}

	public async stopAll() {
		const context = this.createContext();

		for (const plugin of [...this.plugins.values()].reverse()) {
			await this.runLifecycleStep(plugin, 'stopping', 'stopped', async () => {
				await plugin.stop?.(context);
			});
		}
	}

	public get(id: string) {
		return this.plugins.get(id) ?? null;
	}

	public listManifests(): readonly JasperPluginManifest[] {
		return [...this.plugins.values()].map((plugin) => plugin.manifest);
	}

	public listPlugins(): readonly JasperPlugin[] {
		return [...this.plugins.values()];
	}

	public listStatuses(): readonly PluginLifecycleStatus[] {
		return [...this.statuses.values()].map((status) => ({ ...status }));
	}

	public isReady() {
		return this.listStatuses().every((status) => status.state === 'started' || status.state === 'stopped');
	}

	private async runLifecycleStep(
		plugin: JasperPlugin,
		pendingState: PluginLifecycleState,
		successState: PluginLifecycleState,
		run: () => Promise<void>
	) {
		const started = Date.now();
		this.updateStatus(plugin.manifest.id, { state: pendingState, lastError: null, lastDurationMs: null });

		try {
			await run();
			const now = new Date();
			this.updateStatus(plugin.manifest.id, {
				state: successState,
				lastDurationMs: Date.now() - started,
				initializedAt: successState === 'initialized' ? now : undefined,
				startedAt: successState === 'started' ? now : undefined,
				stoppedAt: successState === 'stopped' ? now : undefined
			});
		} catch (error) {
			this.updateStatus(plugin.manifest.id, {
				state: 'failed',
				lastDurationMs: Date.now() - started,
				lastError: error instanceof Error ? error.message : String(error)
			});
			throw error;
		}
	}

	private updateStatus(id: string, update: Partial<Omit<PluginLifecycleStatus, 'id' | 'name'>>) {
		const current = this.statuses.get(id);
		if (!current) return;

		this.statuses.set(id, {
			...current,
			...removeUndefined(update),
			lastTransitionAt: new Date()
		});
	}

	private createContext(): JasperPluginContext {
		return {
			client: this.client,
			container,
			manager: this
		};
	}

	private validateDependencyOrder() {
		const loaded = new Set<string>();

		for (const plugin of this.plugins.values()) {
			for (const dependency of plugin.manifest.dependencies ?? []) {
				if (!loaded.has(dependency)) {
					throw new Error(`Plugin '${plugin.manifest.id}' must be registered after dependency '${dependency}'.`);
				}
			}

			loaded.add(plugin.manifest.id);
		}
	}
}

function createInitialStatus(manifest: JasperPluginManifest): PluginLifecycleStatus {
	return {
		id: manifest.id,
		name: manifest.name,
		state: 'registered',
		lastTransitionAt: new Date(),
		lastDurationMs: null,
		lastError: null,
		initializedAt: null,
		startedAt: null,
		stoppedAt: null
	};
}

function removeUndefined<T extends Record<string, unknown>>(input: T) {
	return Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined)) as Partial<T>;
}
