import { Events, Listener, type AutocompleteInteractionPayload } from '@sapphire/framework';
import { captureSentryException } from '../../lib';

export class SentryCommandAutocompleteErrorListener extends Listener<typeof Events.CommandAutocompleteInteractionError> {
	public constructor(context: Listener.LoaderContext, options: Listener.Options) {
		super(context, { ...options, event: Events.CommandAutocompleteInteractionError });
	}

	public run(error: unknown, payload: AutocompleteInteractionPayload) {
		return captureSentryException(error, {
			level: 'error',
			tags: { event: Events.CommandAutocompleteInteractionError },
			extra: {
				command: payload.command.name,
				guildId: payload.interaction.guildId,
				channelId: payload.interaction.channelId,
				userId: payload.interaction.user.id
			}
		});
	}
}
