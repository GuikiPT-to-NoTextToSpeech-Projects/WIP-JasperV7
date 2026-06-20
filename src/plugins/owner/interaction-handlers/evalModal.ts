import { ApplyOptions } from '@sapphire/decorators';
import { InteractionHandler, InteractionHandlerTypes } from '@sapphire/framework';
import { envParseArray } from '@skyra/env-utilities';
import { MessageFlags, type ModalSubmitInteraction } from 'discord.js';
import { componentsV2Edit, componentsV2Interaction } from '../../core/utils/componentsV2';
import {
	circularReplacer,
	escapeEvalCodeBlock,
	evalCodeFieldId,
	evalModalIdPrefix,
	evalModalTtlMs,
	sanitizeEvalOutput,
	truncateEvalOutput,
	withEvalTimeout
} from '../lib/eval';

type AsyncFn = (...args: unknown[]) => Promise<unknown>;
type AsyncFunctionConstructor = new (...args: string[]) => AsyncFn;

interface EvalModalData {
	ephemeral: boolean;
	userId: string | null;
	createdAt: number | null;
}

@ApplyOptions<InteractionHandler.Options>({ interactionHandlerType: InteractionHandlerTypes.ModalSubmit })
export class EvalModalHandler extends InteractionHandler {
	public override parse(interaction: ModalSubmitInteraction) {
		const [prefix, maybeUserId, maybeFlag, maybeCreatedAt] = interaction.customId.split(':');
		if (prefix !== evalModalIdPrefix) return this.none();

		if (!maybeFlag) return this.some<EvalModalData>({ ephemeral: maybeUserId !== '0', userId: null, createdAt: null });
		return this.some<EvalModalData>({
			ephemeral: maybeFlag !== '0',
			userId: maybeUserId ?? null,
			createdAt: maybeCreatedAt ? Number(maybeCreatedAt) : null
		});
	}

	public override async run(interaction: ModalSubmitInteraction, data: EvalModalData) {
		if (!envParseArray('OWNERS').includes(interaction.user.id)) {
			return interaction.reply(
				componentsV2Interaction({
					title: 'Eval',
					description: 'Owner commands may only be used by the bot owner.',
					ephemeral: true,
					variant: 'danger'
				})
			);
		}

		if (data.userId && data.userId !== interaction.user.id) {
			return interaction.reply(
				componentsV2Interaction({
					title: 'Eval',
					description: 'This eval modal belongs to another owner session.',
					ephemeral: true,
					variant: 'danger'
				})
			);
		}

		if (data.createdAt && Date.now() - data.createdAt > evalModalTtlMs) {
			return interaction.reply(
				componentsV2Interaction({
					title: 'Eval',
					description: 'This eval modal expired. Run `/eval` again.',
					ephemeral: true,
					variant: 'warning'
				})
			);
		}

		const code = interaction.fields.getTextInputValue(evalCodeFieldId);
		await interaction.deferReply({ flags: data.ephemeral ? MessageFlags.Ephemeral : undefined });

		const started = Date.now();
		let success = true;
		let output: string;

		try {
			const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor as AsyncFunctionConstructor;
			const fn = new AsyncFunction('client', 'container', 'interaction', code);
			const result = await withEvalTimeout(fn(this.container.client, this.container, interaction));
			output = result === undefined ? 'undefined' : (JSON.stringify(result, circularReplacer(), 2) ?? String(result));
		} catch (error) {
			success = false;
			output =
				error instanceof Error ? JSON.stringify({ name: error.name, message: error.message, stack: error.stack }, null, 2) : String(error);
		}

		const clientToken = this.container.client.token ?? '';
		const sanitizedCode = truncateEvalOutput(escapeEvalCodeBlock(sanitizeEvalOutput(code, clientToken ? [clientToken] : [])));
		const sanitizedOutput = truncateEvalOutput(escapeEvalCodeBlock(sanitizeEvalOutput(output, clientToken ? [clientToken] : [])));
		const durationMs = Date.now() - started;

		void this.container.services.core?.audit
			.record({
				guildId: interaction.guildId,
				actorId: interaction.user.id,
				action: success ? 'owner_eval.success' : 'owner_eval.error',
				targetType: 'owner_eval',
				metadata: { durationMs, codeLength: code.length }
			})
			.catch(() => undefined);

		return interaction.editReply(
			componentsV2Edit({
				title: success ? 'Eval Result' : 'Eval Error',
				description: `Executed in ${durationMs}ms`,
				blocks: [
					{ type: 'text', content: `### Input\n\`\`\`js\n${sanitizedCode}\n\`\`\`` },
					{ type: 'separator' },
					{ type: 'text', content: `### ${success ? 'Result' : 'Error'}\n\`\`\`json\n${sanitizedOutput}\n\`\`\`` }
				]
			})
		);
	}
}
