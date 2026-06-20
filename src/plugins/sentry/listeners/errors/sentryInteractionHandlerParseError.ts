import { Events, Listener, type InteractionHandlerParseError } from '@sapphire/framework';
import { captureSentryException } from '../../lib';

export class SentryInteractionHandlerParseErrorListener extends Listener<typeof Events.InteractionHandlerParseError> {
	public constructor(context: Listener.LoaderContext, options: Listener.Options) {
		super(context, { ...options, event: Events.InteractionHandlerParseError });
	}

	public run(error: unknown, payload: InteractionHandlerParseError) {
		return captureSentryException(error, {
			level: 'error',
			tags: { event: Events.InteractionHandlerParseError },
			extra: {
				handler: payload.handler.name,
				guildId: payload.interaction.guildId,
				channelId: payload.interaction.channelId,
				userId: payload.interaction.user.id
			}
		});
	}
}
