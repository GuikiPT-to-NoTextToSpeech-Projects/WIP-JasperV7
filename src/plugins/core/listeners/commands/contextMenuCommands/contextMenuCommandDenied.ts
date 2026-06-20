import type { ContextMenuCommandDeniedPayload, Events } from '@sapphire/framework';
import { Listener, UserError } from '@sapphire/framework';
import { componentsV2Edit, componentsV2Interaction } from '../../../utils/componentsV2';

export class UserEvent extends Listener<typeof Events.ContextMenuCommandDenied> {
	public override async run({ context, message: content }: UserError, { interaction }: ContextMenuCommandDeniedPayload) {
		if (Reflect.get(Object(context), 'silent')) return;

		if (interaction.deferred || interaction.replied) {
			return interaction.editReply(componentsV2Edit({ title: 'Command Denied', description: content, allowedUserId: interaction.user.id }));
		}

		return interaction.reply(
			componentsV2Interaction({ title: 'Command Denied', description: content, allowedUserId: interaction.user.id, ephemeral: true })
		);
	}
}
