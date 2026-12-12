import { fileURLToPath } from 'node:url';

export const AUTH_MIGRATIONS_TABLE = 'drizzle_migrations';

export const authMigrationsDir = fileURLToPath(
  new URL('./migrations', import.meta.url),
);
