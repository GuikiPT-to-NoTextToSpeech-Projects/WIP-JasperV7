import { ApplyOptions } from '@sapphire/decorators';
import { Events, Listener } from '@sapphire/framework';
import type { Message } from 'discord.js';

@ApplyOptions<Listener.Options>({ event: Events.MessageCreate })
export class SupportThreadActivityListener extends Listener<typeof Events.MessageCreate> {
	public override async run(message: Message) {
		await this.container.services.support?.threadMonitor.handleMessage(message);
	}
}
