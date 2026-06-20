import { readFileSync } from 'fs';
import { join } from 'path';
import { DiscordInviteLinkRegex, EmojiRegex, MessageLinkRegex, UserOrMemberMentionRegex, WebhookRegex } from '@sapphire/discord-utilities';
import { srcDir } from '../../../lib/constants';

interface AutomodRule {
	name: string;
	blockedWords: string[];
	regexPatterns: string[];
	allowedWords: string[];
	mentionTotalLimit: number | null;
	mentionRaidProtectionEnabled: boolean;
}

type AutomodMatchType = 'word' | 'regex' | 'mention';

export interface AutomodMatch {
	matchedRule: string;
	matchedRuleId: string;
	matchType: AutomodMatchType;
	matchedPattern: string;
	caughtText?: string;
}

export interface AutomodCheckResult {
	isBlocked: boolean;
	matchedRule?: string;
	matchedRuleId?: string;
	matchType?: AutomodMatchType;
	matchedPattern?: string;
	caughtText?: string;
	isAllowed?: boolean;
	allowedPattern?: string;
	allMatches: AutomodMatch[];
	matchCount: number;
}

export class AutomodRuleChecker {
	private rules: Record<string, AutomodRule> = {};
	private readonly regexCache = new Map<string, RegExp | null>();

	public constructor() {
		this.loadRules();
	}

	public reload() {
		this.loadRules();
	}

	public checkContent(content: string): AutomodCheckResult {
		const allMatches: AutomodMatch[] = [];
		let allowedResult: AutomodCheckResult | null = null;

		for (const [ruleId, rule] of Object.entries(this.rules)) {
			const lowerContent = content.toLowerCase();

			for (const allowedPattern of rule.allowedWords) {
				if (this.matchesPattern(lowerContent, allowedPattern.toLowerCase())) {
					allowedResult ??= {
						isBlocked: false,
						matchedRule: rule.name,
						matchedRuleId: ruleId,
						isAllowed: true,
						allowedPattern,
						allMatches,
						matchCount: 0
					};
				}
			}

			for (const blockedWord of rule.blockedWords) {
				if (this.matchesPattern(lowerContent, blockedWord.toLowerCase())) {
					allMatches.push({ matchedRule: rule.name, matchedRuleId: ruleId, matchType: 'word', matchedPattern: blockedWord });
				}
			}

			for (const pattern of rule.regexPatterns) {
				const regex = this.buildRegex(pattern);
				const match = regex?.exec(content);
				if (match)
					allMatches.push({
						matchedRule: rule.name,
						matchedRuleId: ruleId,
						matchType: 'regex',
						matchedPattern: pattern,
						caughtText: match[0]
					});
			}

			const mentionMatch = this.checkMentionLimit(content, rule, ruleId);
			if (mentionMatch) allMatches.push(mentionMatch);
		}

		if (allowedResult) return { ...allowedResult, allMatches, matchCount: allMatches.length };
		if (allMatches.length === 0) return { isBlocked: false, allMatches: [], matchCount: 0 };

		const first = allMatches[0];
		return { isBlocked: true, ...first, allMatches, matchCount: allMatches.length };
	}

	public getRuleNames() {
		return Object.fromEntries(Object.entries(this.rules).map(([id, rule]) => [id, rule.name]));
	}

	private loadRules() {
		this.regexCache.clear();
		try {
			const raw = JSON.parse(readFileSync(join(srcDir, 'data', 'automod-rules.json'), 'utf8')) as unknown;
			this.rules = normalizeRules(raw);
		} catch {
			this.rules = {};
		}
	}

	private checkMentionLimit(content: string, rule: AutomodRule, ruleId: string): AutomodMatch | null {
		if (!rule.mentionTotalLimit || rule.mentionTotalLimit < 1) return null;
		const mentions = content.match(/<@!?\d+>|<@&\d+>|@(everyone|here)\b/gi) ?? [];
		if (mentions.length <= rule.mentionTotalLimit) return null;

		return {
			matchedRule: rule.name,
			matchedRuleId: ruleId,
			matchType: 'mention',
			matchedPattern: `Max ${rule.mentionTotalLimit} mentions`,
			caughtText: `${mentions.length} mentions detected`
		};
	}

	private buildRegex(pattern: string) {
		if (this.regexCache.has(pattern)) return this.regexCache.get(pattern) ?? null;

		let regex: RegExp | null;
		switch (pattern) {
			case 'discord-invite':
				regex = DiscordInviteLinkRegex;
				break;
			case 'user-mention':
				regex = UserOrMemberMentionRegex;
				break;
			case 'custom-emoji':
				regex = EmojiRegex;
				break;
			case 'message-link':
				regex = MessageLinkRegex;
				break;
			case 'webhook':
				regex = WebhookRegex;
				break;
			default:
				try {
					regex =
						pattern.length > 500 ? null : new RegExp(pattern.replace(/\(\?([imsu]+)\)/g, ''), pattern.includes('\\p{') ? 'imu' : 'im');
				} catch {
					regex = null;
				}
		}

		this.regexCache.set(pattern, regex);
		return regex;
	}

	private matchesPattern(content: string, pattern: string) {
		if (pattern.length > 500) return false;
		if (pattern === content) return true;
		if (pattern.includes('*')) {
			const regex = new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\*/g, '.*'), 'i');
			return regex.test(content);
		}

		const special = /[<>@#.\-/\\]/.test(pattern);
		if (special) return content.includes(pattern);
		return new RegExp(`\\b${pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(content);
	}
}

function normalizeRules(raw: unknown): Record<string, AutomodRule> {
	const source = Array.isArray(raw)
		? Object.fromEntries(raw.map((entry) => [String((entry as { id?: unknown }).id), entry]))
		: (raw as { rules?: unknown }).rules;
	if (!source || typeof source !== 'object') return {};

	const rules: Record<string, AutomodRule> = {};
	for (const [id, value] of Object.entries(source as Record<string, Record<string, unknown>>)) {
		if (value.enabled === false) continue;
		const trigger = (value.trigger as { raw?: Record<string, unknown> } | undefined)?.raw;
		rules[id] = {
			name: typeof value.name === 'string' ? value.name : id,
			blockedWords: normalizeList(value.blockedWords ?? trigger?.keywordFilter),
			regexPatterns: normalizeList(value.regexPatterns ?? trigger?.regexPatterns),
			allowedWords: normalizeList(value.allowedWords ?? trigger?.allowList),
			mentionTotalLimit:
				typeof value.mentionTotalLimit === 'number'
					? value.mentionTotalLimit
					: typeof trigger?.mentionTotalLimit === 'number'
						? trigger.mentionTotalLimit
						: null,
			mentionRaidProtectionEnabled: Boolean(value.mentionRaidProtectionEnabled ?? trigger?.mentionRaidProtectionEnabled)
		};
	}

	return rules;
}

function normalizeList(value: unknown) {
	return Array.isArray(value)
		? value
				.filter((entry): entry is string => typeof entry === 'string')
				.map((entry) => entry.trim())
				.filter(Boolean)
		: [];
}
