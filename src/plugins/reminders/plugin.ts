import type { JasperPlugin, JasperPluginContext, JasperPluginManifest } from '../../lib/plugins/types';
import { ReminderService } from './services/ReminderService';

export const remindersPluginManifest: JasperPluginManifest = {
	id: 'reminders',
	name: 'Reminders',
	version: '0.1.0',
	description: 'User reminder scheduling and delivery.',
	dependencies: ['core', 'guild-config'],
	guildToggleable: true,
	dashboard: {
		configurable: false,
		readPolicy: { allowManageGuild: true },
		writePolicy: { allowManageGuild: true },
		navLabel: 'Reminders',
		summary: 'Reminder delivery can be enabled or disabled per guild.'
	}
};

export class RemindersPlugin implements JasperPlugin {
	public readonly manifest = remindersPluginManifest;

	public constructor(public readonly rootPath: string) {}

	public registerContainer({ client, container }: JasperPluginContext) {
		container.services.reminders = {
			reminders: new ReminderService(container.database, client)
		};
	}

	public start({ container }: JasperPluginContext) {
		container.services.reminders?.reminders.start();
	}

	public stop({ container }: JasperPluginContext) {
		container.services.reminders?.reminders.stop();
	}
}
