// Applies every SQL file in db/migrations in name order.
// Run: node --env-file=.env scripts/db-migrate.mjs
import fs from 'node:fs/promises';
import path from 'node:path';
import pg from 'pg';

const DIR = path.join(process.cwd(), 'db', 'migrations');

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set. Add it to the env file.');
  const files = (await fs.readdir(DIR)).filter((f) => f.endsWith('.sql')).sort();
  if (!files.length) throw new Error('No SQL files in ' + DIR);

  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    for (const file of files) {
      const sql = await fs.readFile(path.join(DIR, file), 'utf8');
      await client.query('begin');
      try {
        await client.query(sql);
        await client.query('commit');
        console.log('applied ' + file);
      } catch (e) {
        await client.query('rollback');
        throw new Error(file + ': ' + e.message);
      }
    }
    const { rows } = await client.query(
      "select count(*)::int as n from information_schema.tables where table_schema = 'public'"
    );
    console.log('tables in public schema: ' + rows[0].n);
  } finally {
    await client.end();
  }
}

main().catch((e) => {
  console.error('migration failed: ' + e.message);
  process.exit(1);
});
