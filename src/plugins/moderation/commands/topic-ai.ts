import { ApplyOptions } from '@sapphire/decorators';
import { Command, CommandOptionsRunTypeEnum } from '@sapphire/framework';
import type { GuildTextBasedChannel } from 'discord.js';
import { componentsV2Edit, componentsV2Interaction } from '../../core/utils/componentsV2';

const rulesPrompt =
	'Generate one short, safe, family-friendly community discussion topic in English. Avoid politics, religion, NSFW, hate, personal data, dating, ragebait, advertising, and divisive topics. Return only the topic text.';

@ApplyOptions<Command.Options>({
	description: 'Generate and post a safe discussion topic with AI.',
	preconditions: [
		{
			name: 'PluginPermission',
			context: {
				permission: 'topics',
				errorMessage: 'You need an allowed admin or staff role to use AI topics.'
			}
		},
		{
			name: 'JasperCooldown',
			context: {
				bucket: 'topic-ai',
				limit: 2,
				windowSeconds: 120,
				scope: 'guild',
				errorMessage: 'AI topic generation is cooling down for this server.'
			}
		}
	],
	requiredClientPermissions: ['SendMessages'],
	runIn: [CommandOptionsRunTypeEnum.GuildAny]
})
export class UserCommand extends Command {
	public override registerApplicationCommands(registry: Command.Registry) {
		registry.registerChatInputCommand((builder) =>
			builder
				.setName(this.name)
				.setDescription(this.description)
				.addStringOption((option) =>
					option.setName('prompt').setDescription('Optional safe theme for the generated topic.').setMaxLength(200)
				)
		);
	}

	public override async chatInputRun(interaction: Command.ChatInputCommandInteraction) {
		if (!interaction.guildId || !interaction.channel?.isTextBased()) {
			return interaction.reply(
				componentsV2Interaction({
					title: 'AI Topic',
					description: 'This command can only be used in a server text channel.',
					ephemeral: true
				})
			);
		}

		await interaction.deferReply({ ephemeral: true });
		const prompt = interaction.options.getString('prompt');
		const topic = await this.generateTopic(interaction.guildId, prompt);
		if (!topic)
			return interaction.editReply(
				componentsV2Edit({ title: 'AI Topic', description: 'No AI provider is configured. Set `GEMINI_API_KEY` to enable this command.' })
			);

		const record = await this.container.services.moderation!.aiTopics.createAITopic(interaction.guildId, topic, prompt);
		await this.container.services.moderation!.aiTopics.approveTopic(record.id, interaction.user.id);
		await (interaction.channel as GuildTextBasedChannel).send({ content: `## ${topic}` });

		return interaction.editReply(componentsV2Edit({ title: 'AI Topic', description: `Posted topic #${record.id}.`, lines: [topic] }));
	}

	private async generateTopic(guildId: string, userPrompt: string | null) {
		const apiKey = process.env.GEMINI_API_KEY;
		if (!apiKey) return null;

		const [topics, approved, rejected] = await Promise.all([
			this.container.services.moderation!.topics.listTopics(guildId),
			this.container.services.moderation!.aiTopics.getApprovedTopicValues(guildId),
			this.container.services.moderation!.aiTopics.getRejectedTopicValues(guildId)
		]);
		const avoid = [...topics.map((topic) => topic.value), ...approved, ...rejected].slice(-150);
		const text = `${rulesPrompt}\n${userPrompt ? `Theme: ${userPrompt}\n` : ''}${avoid.length ? `Avoid repeating these topics:\n${avoid.join('\n')}` : ''}`;

		const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ contents: [{ parts: [{ text }] }] })
		}).catch(() => null);
		if (!response?.ok) return null;

		const payload = (await response.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
		return (
			payload.candidates?.[0]?.content?.parts?.[0]?.text
				?.trim()
				.replace(/^#+\s*/, '')
				.slice(0, 200) ?? null
		);
	}
}
