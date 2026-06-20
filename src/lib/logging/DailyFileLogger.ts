import { createWriteStream, mkdirSync, readdirSync, rmSync, type WriteStream } from 'fs';
import { join, resolve } from 'path';
import { Writable } from 'stream';

export interface DailyFileLoggerOptions {
	directory?: string;
	retentionDays?: number;
	stdout?: NodeJS.WritableStream;
	stderr?: NodeJS.WritableStream;
}

export interface DailyFileLogger {
	stdout: NodeJS.WritableStream;
	stderr: NodeJS.WritableStream;
	close(): Promise<void>;
}

const defaultRetentionDays = 14;
const maxRetentionDays = 14;
const logFilePattern = /^(\d{4}-\d{2}-\d{2})\.log$/;
const ansiPattern = /\x1B\[[0-?]*[ -/]*[@-~]/g;

export function createDailyFileLogger(options: DailyFileLoggerOptions = {}): DailyFileLogger {
	const writer = new DailyLogWriter({
		directory: resolve(options.directory ?? process.env.LOG_DIR ?? 'logs'),
		retentionDays: normalizeRetentionDays(options.retentionDays ?? parseRetentionDays(process.env.LOG_RETENTION_DAYS))
	});

	return {
		stdout: new TeeLogStream(options.stdout ?? process.stdout, writer),
		stderr: new TeeLogStream(options.stderr ?? process.stderr, writer),
		close: () => writer.close()
	};
}

class TeeLogStream extends Writable {
	public constructor(
		private readonly target: NodeJS.WritableStream,
		private readonly writer: DailyLogWriter
	) {
		super();
	}

	public override _write(chunk: Buffer | string, encoding: BufferEncoding, callback: (error?: Error | null) => void) {
		this.target.write(chunk);
		this.writer.write(chunk, encoding, callback);
	}
}

class DailyLogWriter {
	private currentDate: string | null = null;
	private stream: WriteStream | null = null;
	private lastCleanupDate: string | null = null;

	public constructor(private readonly options: Required<Pick<DailyFileLoggerOptions, 'directory' | 'retentionDays'>>) {}

	public write(chunk: Buffer | string, _encoding: BufferEncoding, callback: (error?: Error | null) => void) {
		try {
			const stream = this.getStream();
			const content = stripAnsi(Buffer.isBuffer(chunk) ? chunk.toString('utf8') : chunk);
			stream.write(content, 'utf8', callback);
		} catch (error) {
			callback(error instanceof Error ? error : new Error(String(error)));
		}
	}

	public async close() {
		if (!this.stream) return;

		const stream = this.stream;
		this.stream = null;
		this.currentDate = null;

		await new Promise<void>((resolveClose, rejectClose) => {
			stream.once('error', rejectClose);
			stream.end(resolveClose);
		});
	}

	private getStream() {
		const today = formatLocalDate(new Date());

		if (this.stream && this.currentDate === today) return this.stream;

		this.stream?.end();
		mkdirSync(this.options.directory, { recursive: true });
		this.stream = createWriteStream(join(this.options.directory, `${today}.log`), { flags: 'a', encoding: 'utf8' });
		this.currentDate = today;
		this.cleanupOldLogs(today);

		return this.stream;
	}

	private cleanupOldLogs(today: string) {
		if (this.lastCleanupDate === today) return;

		const cutoff = getCutoffDate(this.options.retentionDays);

		for (const entry of readdirSync(this.options.directory, { withFileTypes: true })) {
			if (!entry.isFile()) continue;

			const match = logFilePattern.exec(entry.name);
			if (!match || match[1] >= cutoff) continue;

			rmSync(join(this.options.directory, entry.name), { force: true });
		}

		this.lastCleanupDate = today;
	}
}

function parseRetentionDays(value: string | undefined) {
	if (!value) return defaultRetentionDays;

	const parsed = Number.parseInt(value, 10);
	return Number.isFinite(parsed) ? parsed : defaultRetentionDays;
}

function normalizeRetentionDays(value: number) {
	return Math.min(maxRetentionDays, Math.max(1, Math.floor(value)));
}

function getCutoffDate(retentionDays: number) {
	const cutoff = new Date();
	cutoff.setHours(0, 0, 0, 0);
	cutoff.setDate(cutoff.getDate() - (retentionDays - 1));
	return formatLocalDate(cutoff);
}

function formatLocalDate(date: Date) {
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, '0');
	const day = String(date.getDate()).padStart(2, '0');
	return `${year}-${month}-${day}`;
}

function stripAnsi(value: string) {
	return value.replace(ansiPattern, '');
}
