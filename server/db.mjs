// Shared Prisma Postgres pool. Server code only: never import this from a 'use client' file.
import pg from 'pg';

if (!process.env.DATABASE_URL) {
  try { process.loadEnvFile(); } catch {}
}

const connectionString = process.env.DATABASE_URL || '';
const globalForDb = globalThis;

// One pool per server process. In dev the module can reload, so the pool lives on globalThis.
export const pool = globalForDb.__apexgpPool
  || (globalForDb.__apexgpPool = connectionString ? new pg.Pool({ connectionString, max: 5 }) : null);
