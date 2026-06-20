import { Events, Listener, type ListenerErrorPayload } from '@sapphire/framework';
import { captureSentryException } from '../../lib';

export class SentryListenerErrorListener extends Listener<typeof Events.ListenerError> {
	public constructor(context: Listener.LoaderContext, options: Listener.Options) {
		super(context, { ...options, event: Events.ListenerError });
	}

	public run(error: unknown, payload: ListenerErrorPayload) {
		return captureSentryException(error, {
			level: 'error',
			tags: { event: Events.ListenerError },
			extra: { listener: payload.piece.name }
		});
	}
}
