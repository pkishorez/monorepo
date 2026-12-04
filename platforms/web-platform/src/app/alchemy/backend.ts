import type { WorkerProps } from '@alchemy.run/cloudflare';
import { noFake } from '../no-fake/index.ts';
import type { Where } from './stage.ts';

/*
 * How a backend Worker is bundled, which `Site` does through Vite for the
 * site. Under `alchemy dev` it reads every workspace package's source
 * through the `@kestack/source` export condition, so nothing is built
 * first; rolldown adds `import` or `require` itself, so neither is listed.
 * Anywhere else it reads their `dist`, and fails if it carries a fake.
 */

type Build = NonNullable<WorkerProps['build']>;

const DEV_WORKER_CONDITIONS = [
  '@kestack/source',
  'workerd',
  'worker',
  'browser',
  'module',
  'default',
] as const;

/** A backend Worker's `build`, spread into its props: `...backend(at)`. */
export const backend = (at: Pick<Where, 'dev'>): { readonly build: Build } =>
  at.dev
    ? {
        build: {
          input: { resolve: { conditionNames: [...DEV_WORKER_CONDITIONS] } },
        },
      }
    : { build: { input: { plugins: [noFake() as never] } } };
