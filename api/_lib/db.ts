import { Pool } from 'pg';

let pool: Pool | null = null;
let tableReady = false;

export function isCloudConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.BETTER_AUTH_SECRET);
}

export function getPool(): Pool {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL is not configured');
    }
    const isLocal = connectionString.includes('localhost') || connectionString.includes('127.0.0.1');
    pool = new Pool({
      connectionString,
      ssl: isLocal ? false : { rejectUnauthorized: false },
      max: 5,
    });
  }
  return pool;
}

export async function ensureProjectsTable(): Promise<void> {
  if (tableReady) return;
  const db = getPool();
  await db.query(`
    CREATE TABLE IF NOT EXISTS ez_projects (
      id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      discipline TEXT NOT NULL DEFAULT 'arquitectura',
      data JSONB NOT NULL,
      resources JSONB NOT NULL DEFAULT '[]'::jsonb,
      version INTEGER NOT NULL DEFAULT 1,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (user_id, id)
    );
  `);
  tableReady = true;
}
