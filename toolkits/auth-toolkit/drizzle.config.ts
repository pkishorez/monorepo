import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'sqlite',
  schema: './src/worker/service/database/schema.generated.ts',
  out: './src/worker/service/database/migrations',
});
