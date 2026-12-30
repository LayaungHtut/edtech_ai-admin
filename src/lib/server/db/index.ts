import { drizzle } from 'drizzle-orm/neon-http';
import { drizzle as drizzleServerless } from 'drizzle-orm/neon-serverless';
import { neon, Pool } from '@neondatabase/serverless';
import * as schema from './schema';
import { DATABASE_URL } from '$app/env/private';

if (!DATABASE_URL) {
	throw new Error('DATABASE_URL is not set');
}

const sqlClient = neon(DATABASE_URL);

export const db = drizzle(sqlClient, { schema });

let poolInstance: Pool | null = null;

/**
 * Provides an ACID transaction-capable Drizzle client backed by Neon serverless Pool.
 * Use this for multi-step atomic operations (e.g., user suspension + session revocation,
 * role updates + audit log, or import approval + canonical publish).
 */
export function getTransactionalDb() {
	if (!poolInstance) {
		poolInstance = new Pool({ connectionString: DATABASE_URL });
	}
	return drizzleServerless(poolInstance, { schema });
}

export type Database = typeof db;
