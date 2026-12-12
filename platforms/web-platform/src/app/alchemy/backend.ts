import type { WorkerProps } from '@alchemy.run/cloudflare';
import { noFake } from '../no-fake/index.ts';
import type { Where } from './stage.ts';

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
