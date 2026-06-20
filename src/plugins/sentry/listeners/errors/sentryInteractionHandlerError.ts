import { Events, Listener, type InteractionHandlerError } from '@sapphire/framework';
import { captureSentryException } from '../../lib';

export class SentryInteractionHandlerErrorListener extends Listener<typeof Events.InteractionHandlerError> {
	public constructor(context: Listener.LoaderContext, options: Listener.Options) {
		super(context, { ...options, event: Events.InteractionHandlerError });
	}

	public run(error: unknown, payload: InteractionHandlerError) {
		return captureSentryException(error, {
			level: 'error',
			tags: { event: Events.InteractionHandlerError },
			extra: {
				handler: payload.handler.name,
				guildId: payload.interaction.guildId,
				channelId: payload.interaction.channelId,
				userId: payload.interaction.user.id
			}
		});
	}
}
