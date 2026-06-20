import type { Events } from '@sapphire/framework';
import { Listener } from '@sapphire/framework';
import type { Message } from 'discord.js';
import { DefaultPrefix } from '../../../lib/constants';
import { componentsV2Message } from '../utils/componentsV2';

export class UserEvent extends Listener<typeof Events.MentionPrefixOnly> {
	public override async run(message: Message) {
		if (!message.channel.isSendable()) return;

		const prefix = message.guildId ? await this.container.services.guildConfig?.config.getPrefix(message.guildId) : null;
		return message.channel.send(
			componentsV2Message({
				title: 'Prefix',
				description: `My prefix in this guild is: \`${prefix ?? DefaultPrefix}\``
			})
		);
	}
}
