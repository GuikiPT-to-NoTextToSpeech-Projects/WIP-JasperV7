import { Events, Listener, type ChatInputCommandErrorPayload } from '@sapphire/framework';
import { captureSentryException } from '../../lib';

export class SentryChatInputCommandErrorListener extends Listener<typeof Events.ChatInputCommandError> {
	public constructor(context: Listener.LoaderContext, options: Listener.Options) {
		super(context, { ...options, event: Events.ChatInputCommandError });
	}

	public run(error: unknown, payload: ChatInputCommandErrorPayload) {
		return captureSentryException(error, {
			level: 'error',
			tags: { event: Events.ChatInputCommandError },
			extra: {
				command: payload.command.name,
				guildId: payload.interaction.guildId,
				channelId: payload.interaction.channelId,
				userId: payload.interaction.user.id
			}
		});
	}
}
