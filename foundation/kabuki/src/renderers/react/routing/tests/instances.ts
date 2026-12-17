import type { LiveInstance, Runtime } from '../../../../core/index.ts';

export const appOf = (runtime: Runtime<any>) =>
  (runtime.root.children as Record<string, unknown>)[
    'app'
  ] as LiveInstance<any>;

export const kid = (
  instance: LiveInstance<any> | undefined,
  slot: string,
): LiveInstance<any> | undefined =>
  instance?.children[slot as never] as LiveInstance<any> | undefined;

export const model = (runtime: Runtime<any>) =>
  runtime.root.model as {
    readonly entries: ReadonlyArray<{ key: string; url: string }>;
    readonly at: number;
    readonly move: { readonly kind: string };
    readonly data: Record<string, { _tag: string }>;
  };
