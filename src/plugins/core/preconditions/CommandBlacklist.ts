import { ApplyOptions } from '@sapphire/decorators';
import { AllFlowsPrecondition, type Command } from '@sapphire/framework';
import { envParseArray } from '@skyra/env-utilities';
import type { ChatInputCommandInteraction, ContextMenuCommandInteraction, Message } from 'discord.js';

@ApplyOptions<AllFlowsPrecondition.Options>({
	position: 30
})
export class UserPrecondition extends AllFlowsPrecondition {
	public override async messageRun(message: Message, command: Command) {
		return this.checkBlacklist(message.guildId, message.author.id, command.name, true);
	}

	public override async chatInputRun(interaction: ChatInputCommandInteraction, command: Command) {
		return this.checkBlacklist(interaction.guildId, interaction.user.id, command.name, false);
	}

	public override async contextMenuRun(interaction: ContextMenuCommandInteraction, command: Command) {
		return this.checkBlacklist(interaction.guildId, interaction.user.id, command.name, false);
	}

	private async checkBlacklist(guildId: string | null, userId: string, commandName: string, silent: boolean) {
		if (!guildId) return this.ok();
		if (commandName === 'command-blacklist' || envParseArray('OWNERS').includes(userId)) return this.ok();

		const entry = await this.container.services.core?.commandBlacklist.findMatch(guildId, userId, commandName);
		if (!entry) return this.ok();

		return this.error({
			message: entry.reason ? `You cannot use this command: ${entry.reason}` : 'You cannot use this command.',
			context: silent ? { silent: true } : {}
		});
	}
}
