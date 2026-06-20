const { existsSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const { drizzle } = require('drizzle-orm/node-postgres');
const { migrate } = require('drizzle-orm/node-postgres/migrator');
const { Pool } = require('pg');

function loadEnv(path) {
	if (!existsSync(path)) return;

	for (const line of readFileSync(path, 'utf8').split(/\r?\n/u)) {
		const trimmed = line.trim();
		if (!trimmed || trimmed.startsWith('#')) continue;

		const separator = trimmed.indexOf('=');
		if (separator === -1) continue;

		const key = trimmed.slice(0, separator).trim();
		const value = trimmed.slice(separator + 1).trim();
		process.env[key] ??= value;
	}
}

async function main() {
	loadEnv(join(process.cwd(), 'src', '.env'));

	if (!process.env.DATABASE_URL) {
		throw new Error('DATABASE_URL is required to run migrations.');
	}

	const pool = new Pool({ connectionString: process.env.DATABASE_URL });
	const database = drizzle(pool);

	try {
		await migrate(database, { migrationsFolder: join(process.cwd(), 'drizzle') });
		console.log('Database migrations applied.');
	} finally {
		await pool.end();
	}
}

main().catch((error) => {
	console.error(error);
	process.exit(1);
});
