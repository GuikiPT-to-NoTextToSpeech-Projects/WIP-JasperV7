export const evalModalIdPrefix = 'eval-modal';
export const evalCodeFieldId = 'eval-code';
export const evalOutputMaxLength = 2048;
export const evalTimeoutMs = 5_000;
export const evalModalTtlMs = 15 * 60_000;

export class EvalTimeoutError extends Error {
	public constructor(timeoutMs = evalTimeoutMs) {
		super(`Eval timed out after ${timeoutMs}ms.`);
		this.name = 'EvalTimeoutError';
	}
}

export function sanitizeEvalOutput(input: string, additionalSecrets: string[] = []) {
	const sensitiveKeyPattern = /token|key|secret|password|webhook|auth|credential|private|api_?url/i;
	const secrets = [
		...Object.entries(process.env)
			.filter(([key, value]) => Boolean(value && value.length >= 8 && sensitiveKeyPattern.test(key)))
			.map(([, value]) => value!),
		...additionalSecrets
	];

	let output = input;
	for (const secret of [...new Set(secrets)].sort((a, b) => b.length - a.length)) {
		output = output.split(secret).join('[REDACTED]');
	}

	return output;
}

export function truncateEvalOutput(output: string) {
	return output.length <= evalOutputMaxLength ? output : `${output.slice(0, evalOutputMaxLength)}\n\n... (output truncated)`;
}

export function escapeEvalCodeBlock(output: string) {
	return output.replace(/```/g, '\\`\\`\\`');
}

export async function withEvalTimeout<T>(promise: Promise<T>, timeoutMs = evalTimeoutMs) {
	let timeout: NodeJS.Timeout | null = null;
	try {
		return await Promise.race([
			promise,
			new Promise<T>((_, reject) => {
				timeout = setTimeout(() => reject(new EvalTimeoutError(timeoutMs)), timeoutMs);
			})
		]);
	} finally {
		if (timeout) clearTimeout(timeout);
	}
}

export function circularReplacer() {
	const seen = new WeakSet<object>();
	return (_key: string, value: unknown) => {
		if (typeof value === 'object' && value !== null) {
			if (seen.has(value)) return '[Circular]';
			seen.add(value);
		}

		return value;
	};
}
