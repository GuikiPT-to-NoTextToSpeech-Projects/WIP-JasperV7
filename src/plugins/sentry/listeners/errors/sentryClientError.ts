import { Events, Listener } from '@sapphire/framework';
import { captureSentryException } from '../../lib';

export class SentryClientErrorListener extends Listener<typeof Events.Error> {
	public constructor(context: Listener.LoaderContext, options: Listener.Options) {
		super(context, { ...options, event: Events.Error });
	}

	public run(error: Error) {
		return captureSentryException(error, { level: 'error', tags: { event: Events.Error } });
	}
}
