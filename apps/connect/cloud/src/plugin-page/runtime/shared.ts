import {
  linkShared,
  type SharedModule,
  sharedIn,
} from '@kestack/connect-protocol/package';

export type SharedLoaders = {
  readonly [M in SharedModule]: () => Promise<object>;
};

const KEY = '@kestack/connect/shared';

type Flat = Readonly<Record<string, unknown>>;

const registry = (): Record<string, Flat> => {
  const global = globalThis as { [key: symbol]: Record<string, Flat> };
  return (global[Symbol.for(KEY)] ??= {});
};

const flatOf = (namespace: object): Flat => {
  const own = namespace as Record<string, unknown>;
  const inner = own['default'];
  const fallback =
    typeof inner === 'object' && inner !== null
      ? (inner as Record<string, unknown>)
      : {};
  return Object.fromEntries(
    [...new Set([...Object.keys(fallback), ...Object.keys(own)])].map(
      (name) => [name, name in own ? own[name] : fallback[name]],
    ),
  );
};

export const shimOf = (module: SharedModule, names: ReadonlyArray<string>) =>
  [
    `const n = globalThis[Symbol.for(${JSON.stringify(KEY)})][${JSON.stringify(module)}];`,
    ...names.map((name, at) => `const v${at} = n[${JSON.stringify(name)}];`),
    `export { ${names.map((name, at) => `v${at} as ${JSON.stringify(name)}`).join(', ')} };`,
  ].join('\n');

const blobUrl = (code: string) =>
  URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));

export interface Lender {
  readonly linked: (code: string) => Promise<string>;
}

export const lend = (loaders: SharedLoaders): Lender => {
  const shims = new Map<SharedModule, Promise<string>>();
  const shimUrl = (module: SharedModule) => {
    const known = shims.get(module);
    if (known !== undefined) return known;
    const made = loaders[module]().then((namespace) => {
      const flat = flatOf(namespace);
      registry()[module] = flat;
      return blobUrl(shimOf(module, Object.keys(flat)));
    });
    shims.set(module, made);
    made.catch(() => shims.delete(module));
    return made;
  };
  return {
    linked: async (code) => {
      const urls = new Map(
        await Promise.all(
          sharedIn(code).map(
            async (module) => [module, await shimUrl(module)] as const,
          ),
        ),
      );
      return linkShared(code, (module) => urls.get(module) ?? module);
    },
  };
};

export const importCode = async (code: string): Promise<unknown> => {
  const url = blobUrl(code);
  try {
    const module = (await import(/* @vite-ignore */ url)) as {
      readonly default?: unknown;
    };
    return module.default;
  } finally {
    URL.revokeObjectURL(url);
  }
};
