import { ApplyOptions } from '@sapphire/decorators';
import { Command, CommandOptionsRunTypeEnum } from '@sapphire/framework';
import { fetchBufferWithLimit } from '../../../lib/http/fetchGuards';
import { componentsV2Edit } from '../../core/utils/componentsV2';

const maxVirusTotalFileBytes = 32 * 1024 * 1024;

@ApplyOptions<Command.Options>({
	description: 'Analyze files, URLs, domains, and IP addresses with VirusTotal.',
	preconditions: [
		{
			name: 'PluginPermission',
			context: {
				permission: 'virustotal',
				errorMessage: 'VirusTotal may only be used by staff, admin, support roles, or Manage Server users.'
			}
		},
		{
			name: 'JasperCooldown',
			context: {
				bucket: 'virustotal',
				limit: 5,
				windowSeconds: 60,
				scope: 'user',
				errorMessage: 'VirusTotal is rate limited. Try again shortly.'
			}
		}
	],
	runIn: [CommandOptionsRunTypeEnum.GuildAny]
})
export class UserCommand extends Command {
	public override registerApplicationCommands(registry: Command.Registry) {
		registry.registerChatInputCommand((builder) =>
			builder
				.setName(this.name)
				.setDescription(this.description)
				.addSubcommand((subcommand) =>
					subcommand
						.setName('ip')
						.setDescription('Analyze an IP address.')
						.addStringOption((option) => option.setName('address').setDescription('IP address.').setRequired(true))
						.addBooleanOption((option) => option.setName('ephemeral').setDescription('Show only to you.'))
				)
				.addSubcommand((subcommand) =>
					subcommand
						.setName('domain')
						.setDescription('Analyze a domain.')
						.addStringOption((option) => option.setName('name').setDescription('Domain name.').setRequired(true))
						.addBooleanOption((option) => option.setName('ephemeral').setDescription('Show only to you.'))
				)
				.addSubcommand((subcommand) =>
					subcommand
						.setName('url')
						.setDescription('Analyze a URL.')
						.addStringOption((option) => option.setName('link').setDescription('URL.').setRequired(true))
						.addBooleanOption((option) => option.setName('ephemeral').setDescription('Show only to you.'))
				)
				.addSubcommand((subcommand) =>
					subcommand
						.setName('file')
						.setDescription('Analyze a file.')
						.addAttachmentOption((option) => option.setName('attachment').setDescription('File to scan.').setRequired(true))
						.addBooleanOption((option) => option.setName('ephemeral').setDescription('Show only to you.'))
				)
		);
	}

	public override async chatInputRun(interaction: Command.ChatInputCommandInteraction) {
		const ephemeral = interaction.options.getBoolean('ephemeral') ?? true;
		await interaction.deferReply({ ephemeral });

		try {
			const service = this.container.services.moderation!.virusTotal;
			const subcommand = interaction.options.getSubcommand(true);
			let target: string;
			let report: unknown;

			if (subcommand === 'ip') {
				target = interaction.options.getString('address', true);
				report = await service.fetchIp(target);
			} else if (subcommand === 'domain') {
				target = interaction.options.getString('name', true);
				report = await service.fetchDomain(target);
			} else if (subcommand === 'url') {
				target = interaction.options.getString('link', true);
				validateHttpUrl(target);
				report = await service.fetchUrlReport(target);
			} else {
				const attachment = interaction.options.getAttachment('attachment', true);
				if (attachment.size > maxVirusTotalFileBytes)
					throw new Error('That file is too large for VirusTotal scanning. Maximum size is 32 MB.');
				target = attachment.name;
				const { buffer } = await fetchBufferWithLimit(attachment.url, { maxBytes: maxVirusTotalFileBytes, timeoutMs: 20_000 });
				const hashes = service.calculateFileHashes(buffer);
				report = await service.fetchExistingFile(hashes.sha256).catch(() => service.uploadFile(buffer, attachment.name));
			}

			return interaction.editReply(
				componentsV2Edit({
					title: `VirusTotal: ${subcommand}`,
					description: target,
					lines: renderVirusTotalSummary(report)
				})
			);
		} catch (error) {
			return interaction.editReply(
				componentsV2Edit({ title: 'VirusTotal', description: error instanceof Error ? error.message : 'VirusTotal request failed.' })
			);
		}
	}
}

function renderVirusTotalSummary(report: unknown) {
	const attributes = getRecord(getRecord(report).data)?.attributes;
	const stats = getRecord(getRecord(attributes).last_analysis_stats);
	const total = Object.values(stats).reduce<number>((sum, value) => sum + (typeof value === 'number' ? value : 0), 0);
	const malicious = typeof stats.malicious === 'number' ? stats.malicious : 0;
	const suspicious = typeof stats.suspicious === 'number' ? stats.suspicious : 0;
	const harmless = typeof stats.harmless === 'number' ? stats.harmless : 0;
	return [`Malicious: ${malicious}`, `Suspicious: ${suspicious}`, `Harmless: ${harmless}`, `Engines: ${total || 'unknown'}`];
}

function getRecord(value: unknown): Record<string, unknown> {
	return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

function validateHttpUrl(value: string) {
	try {
		const url = new URL(value);
		if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('Unsupported protocol.');
	} catch {
		throw new Error('URL scans require a valid http or https URL.');
	}
}
