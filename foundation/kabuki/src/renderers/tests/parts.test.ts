import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { expect, it } from 'vitest';

it.for(
  ['react', 'preact', 'lit', 'snabbdom', 'direct/html'].flatMap((name) => [
    `${name}/view`,
    `${name}/routing`,
  ]),
)('%s loads nothing of the PWA, so an app without one builds', async (part) => {
  const entry = fileURLToPath(new URL(`../${part}/public.ts`, import.meta.url));
  const modules: Array<string> = [];
  await build({
    configFile: false,
    logLevel: 'silent',
    build: {
      write: false,
      minify: false,
      rolldownOptions: {
        input: entry,
        preserveEntrySignatures: 'strict',
        external: /^[^./\0v]/,
      },
    },
    plugins: [
      {
        name: 'seen',
        resolveId: (id) => (id.startsWith('virtual:') ? id : undefined),
        load: (id) => (id.startsWith('virtual:') ? 'export {}' : undefined),
        moduleParsed: ({ id }) => void modules.push(id),
      },
    ],
  });
  expect(modules).toContain(entry);
  expect(
    modules.filter((id) => id.includes('/pwa/') || id.startsWith('virtual:')),
  ).toEqual([]);
});
