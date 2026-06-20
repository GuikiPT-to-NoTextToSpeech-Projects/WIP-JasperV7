import { Events, Listener, type MessageCommandErrorPayload } from '@sapphire/framework';
import { captureSentryException } from '../../lib';

export class SentryMessageCommandErrorListener extends Listener<typeof Events.MessageCommandError> {
	public constructor(context: Listener.LoaderContext, options: Listener.Options) {
		super(context, { ...options, event: Events.MessageCommandError });
	}

	public run(error: unknown, payload: MessageCommandErrorPayload) {
		return captureSentryException(error, {
			level: 'error',
			tags: { event: Events.MessageCommandError },
			extra: {
				command: payload.command.name,
				guildId: payload.message.guildId,
				channelId: payload.message.channelId,
				userId: payload.message.author.id
			}
		});
	}
}
