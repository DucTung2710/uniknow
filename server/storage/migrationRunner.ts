import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { Pool } from 'pg';

export interface MigrationRunnerOptions {
  migrationsDir?: string;
}

function resolveMigrationsDir(customDir?: string): string {
  if (customDir) {
    return path.resolve(customDir);
  }
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const adjacent = path.resolve(currentDir, '..', 'migrations');
  if (fs.existsSync(adjacent)) {
    return adjacent;
  }
  return path.resolve(process.cwd(), 'server', 'migrations');
}

/**
 * Ensures `schema_migrations` exists, scans `server/migrations/*.sql` sorted
 * lexicographically, executes unapplied migrations inside individual transactions,
 * and records each applied `version`.
 */
export async function runPostgresMigrations(
  pool: Pool,
  options?: MigrationRunnerOptions
): Promise<string[]> {
  const migrationsDir = resolveMigrationsDir(options?.migrationsDir);
  if (!fs.existsSync(migrationsDir)) {
    throw new Error(`Migrations directory not found: ${migrationsDir}`);
  }

  const entries = await fs.promises.readdir(migrationsDir);
  const sqlFiles = entries
    .filter((name) => name.toLowerCase().endsWith('.sql'))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  const client = await pool.connect();
  const appliedNow: string[] = [];

  try {
    await client.query('SELECT pg_advisory_lock(84729104)');

    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const existingRes = await client.query<{ version: string }>(
      'SELECT version FROM schema_migrations ORDER BY version ASC'
    );
    const alreadyApplied = new Set(existingRes.rows.map((row) => row.version));

    for (const version of sqlFiles) {
      if (alreadyApplied.has(version)) {
        continue;
      }

      const migrationPath = path.join(migrationsDir, version);
      const sql = await fs.promises.readFile(migrationPath, 'utf-8');

      await client.query('BEGIN');
      try {
        if (sql.trim().length > 0) {
          await client.query(sql);
        }
        const insertRes = await client.query<{ version: string }>(
          `INSERT INTO schema_migrations (version, applied_at)
           VALUES ($1, NOW())
           ON CONFLICT (version) DO NOTHING
           RETURNING version`,
          [version]
        );
        await client.query('COMMIT');

        if ((insertRes.rowCount ?? 1) > 0) {
          appliedNow.push(version);
        }
        alreadyApplied.add(version);
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    }

    return appliedNow;
  } finally {
    await client.query('SELECT pg_advisory_unlock(84729104)').catch(() => {});
    client.release();
  }
}
