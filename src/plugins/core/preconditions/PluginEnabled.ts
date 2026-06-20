import { ApplyOptions } from '@sapphire/decorators';
import { AllFlowsPrecondition, type Command } from '@sapphire/framework';
import type { ChatInputCommandInteraction, ContextMenuCommandInteraction, Message } from 'discord.js';

@ApplyOptions<AllFlowsPrecondition.Options>({
	position: 20
})
export class UserPrecondition extends AllFlowsPrecondition {
	public override async messageRun(message: Message, command: Command) {
		return this.checkPluginState(message.guildId, command);
	}

	public override async chatInputRun(interaction: ChatInputCommandInteraction, command: Command) {
		return this.checkPluginState(interaction.guildId, command);
	}

	public override async contextMenuRun(interaction: ContextMenuCommandInteraction, command: Command) {
		return this.checkPluginState(interaction.guildId, command);
	}

	private async checkPluginState(guildId: string | null, command: Command) {
		if (!guildId) return this.ok();

		const plugin = this.container.plugins.listPlugins().find((entry) => command.location.full.startsWith(entry.rootPath));
		if (!plugin?.manifest.guildToggleable) return this.ok();

		const enabled = await this.container.services.guildConfig?.config.isPluginEnabled(guildId, plugin.manifest.id);
		return enabled ? this.ok() : this.error({ message: `The ${plugin.manifest.name} plugin is disabled in this server.` });
	}
}
