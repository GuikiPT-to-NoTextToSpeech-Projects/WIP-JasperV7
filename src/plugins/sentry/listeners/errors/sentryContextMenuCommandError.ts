import { Events, Listener, type ContextMenuCommandErrorPayload } from '@sapphire/framework';
import { captureSentryException } from '../../lib';

export class SentryContextMenuCommandErrorListener extends Listener<typeof Events.ContextMenuCommandError> {
	public constructor(context: Listener.LoaderContext, options: Listener.Options) {
		super(context, { ...options, event: Events.ContextMenuCommandError });
	}

	public run(error: unknown, payload: ContextMenuCommandErrorPayload) {
		return captureSentryException(error, {
			level: 'error',
			tags: { event: Events.ContextMenuCommandError },
			extra: {
				command: payload.command.name,
				guildId: payload.interaction.guildId,
				channelId: payload.interaction.channelId,
				userId: payload.interaction.user.id
			}
		});
	}
}
