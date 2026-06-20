import { ApplyOptions } from '@sapphire/decorators';
import { Command } from '@sapphire/framework';
import type { Message } from 'discord.js';
import { componentsV2Interaction, componentsV2Message, type ComponentsV2Options } from '../utils/componentsV2';

@ApplyOptions<Command.Options>({
	description: 'Show the Jasper plugin registry.'
})
export class UserCommand extends Command {
	public override registerApplicationCommands(registry: Command.Registry) {
		registry.registerChatInputCommand({
			name: this.name,
			description: this.description
		});
	}

	public override async messageRun(message: Message) {
		return message.reply(componentsV2Message(await this.renderPluginList(message.guildId ?? null)));
	}

	public override async chatInputRun(interaction: Command.ChatInputCommandInteraction) {
		return interaction.reply(componentsV2Interaction({ ...(await this.renderPluginList(interaction.guildId)), ephemeral: true }));
	}

	private async renderPluginList(guildId: string | null): Promise<ComponentsV2Options> {
		const plugins = this.container.plugins.listManifests();
		if (plugins.length === 0) {
			return { title: 'Plugins', description: 'No Jasper plugins are registered.' };
		}

		const states = guildId ? await this.container.services.guildConfig?.config.listPluginStates(guildId) : null;
		const lines = plugins.map((plugin) => {
			const state = states?.find((entry) => entry.id === plugin.id);
			const mode = plugin.guildToggleable ? 'Guild toggleable' : 'Always on';
			const enabled = state ? (state.enabled ? 'enabled' : 'disabled') : plugin.guildToggleable ? 'not configured' : 'enabled';
			return `**${plugin.name}**\n\`${plugin.id}\` v${plugin.version} - ${mode} - ${enabled}`;
		});

		return {
			title: 'Plugins',
			description: 'Registered Jasper plugin registry.',
			lines
		};
	}
}
