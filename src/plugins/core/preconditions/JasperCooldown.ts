import { AllFlowsPrecondition, type Command, type Precondition } from '@sapphire/framework';
import type { ChatInputCommandInteraction, ContextMenuCommandInteraction, Message } from 'discord.js';

type CooldownScope = 'user' | 'guild' | 'channel';

type JasperCooldownContext = Precondition.Context & {
	bucket?: string;
	limit?: number;
	windowSeconds?: number;
	scope?: CooldownScope;
	errorMessage?: string;
};

export class UserPrecondition extends AllFlowsPrecondition {
	public override messageRun(message: Message, command: Command, context: JasperCooldownContext) {
		return this.checkCooldown({
			guildId: message.guildId,
			channelId: message.channelId,
			userId: message.author.id,
			command,
			context,
			silent: true
		});
	}

	public override chatInputRun(interaction: ChatInputCommandInteraction, command: Command, context: JasperCooldownContext) {
		return this.checkCooldown({
			guildId: interaction.guildId,
			channelId: interaction.channelId,
			userId: interaction.user.id,
			command,
			context,
			silent: false
		});
	}

	public override contextMenuRun(interaction: ContextMenuCommandInteraction, command: Command, context: JasperCooldownContext) {
		return this.checkCooldown({
			guildId: interaction.guildId,
			channelId: interaction.channelId,
			userId: interaction.user.id,
			command,
			context,
			silent: false
		});
	}

	private checkCooldown(input: {
		guildId: string | null;
		channelId: string | null;
		userId: string;
		command: Command;
		context: JasperCooldownContext;
		silent: boolean;
	}) {
		const scope = input.context.scope ?? 'user';
		const scopeKey = scope === 'guild' ? input.guildId : scope === 'channel' ? input.channelId : input.userId;
		if (!scopeKey) return this.ok();

		const result = this.container.services.core?.rateLimits.consume({
			bucket: input.context.bucket ?? `command:${input.command.name}`,
			key: `${scope}:${scopeKey}`,
			limit: input.context.limit ?? 1,
			windowMs: Math.max(input.context.windowSeconds ?? 30, 1) * 1000
		});

		if (!result || result.allowed) return this.ok();

		const seconds = Math.ceil(result.retryAfterMs / 1000);
		return this.error({
			message: input.context.errorMessage ?? `Slow down. Try again in ${seconds} second(s).`,
			context: input.silent ? { silent: true } : {}
		});
	}
}

declare module '@sapphire/framework' {
	interface Preconditions {
		JasperCooldown: JasperCooldownContext;
	}
}
