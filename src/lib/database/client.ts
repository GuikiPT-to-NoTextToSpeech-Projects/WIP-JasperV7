import { sql } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool, type PoolConfig } from 'pg';
import * as schema from './schema';

export type JasperDatabase = NodePgDatabase<typeof schema>;
export type JasperDatabasePool = Pool;

export function createDatabasePool(config: string | PoolConfig): JasperDatabasePool {
	const poolConfig = typeof config === 'string' ? { connectionString: config } : config;
	return new Pool(poolConfig);
}

export function createDatabase(pool: JasperDatabasePool): JasperDatabase {
	return drizzle(pool, { schema, casing: 'snake_case' });
}

export function createDatabaseClient(config: string | PoolConfig) {
	const pool = createDatabasePool(config);
	const database = createDatabase(pool);

	return { database, pool };
}

export async function ensureDatabaseReady(database: JasperDatabase) {
	await database.execute(sql`select 1`);
}
