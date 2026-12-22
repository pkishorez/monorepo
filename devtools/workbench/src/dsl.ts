import type { Definition } from './definition.ts';

export interface AppInput {
  readonly run: {
    readonly folder: string;
    readonly build?: string;
    readonly command: string;
    readonly serves?: boolean;
  };
  readonly takes?: Readonly<Record<string, string | Reference>>;
  readonly instances?: { readonly many: { readonly state?: string } };
}

export interface Reference {
  readonly _tag: 'Reference';
  readonly app: object;
  readonly of: 'url' | 'port';
}

interface Addresses {
  readonly url: Reference;
  readonly port: Reference;
}

export type App<I extends AppInput> = { readonly input: I } & (I extends {
  readonly run: { readonly serves: true };
}
  ? I extends { readonly instances: object }
    ? unknown
    : Addresses
  : unknown);

export const app = <const I extends AppInput>(input: I): App<I> => {
  const made: { input: I; url?: Reference; port?: Reference } = { input };
  if (input.run.serves === true && input.instances === undefined) {
    made.url = { _tag: 'Reference', app: made, of: 'url' };
    made.port = { _tag: 'Reference', app: made, of: 'port' };
  }
  return made as App<I>;
};

export const workbench = (
  apps: Readonly<Record<string, { readonly input: AppInput }>>,
): typeof Definition.Encoded => {
  const names = new Map<object, string>(
    Object.entries(apps).map(([name, one]) => [one, name]),
  );
  const nameOfTarget = (key: string, target: object) => {
    const name = names.get(target);
    if (name === undefined)
      throw new Error(
        `[@kestack/workbench] ${key} takes an app that is not in this workbench: add it to workbench({ … })`,
      );
    return name;
  };
  return {
    apps: Object.fromEntries(
      Object.entries(apps).map(([name, { input }]) => [
        name,
        {
          run: { ...input.run, serves: input.run.serves ?? false },
          takes: Object.fromEntries(
            Object.entries(input.takes ?? {}).map(([key, taken]) => [
              key,
              typeof taken === 'string'
                ? taken
                : {
                    _tag: 'Reference' as const,
                    app: nameOfTarget(key, taken.app),
                    of: taken.of,
                  },
            ]),
          ),
          instances:
            input.instances === undefined
              ? { _tag: 'One' as const }
              : { _tag: 'Many' as const, ...input.instances.many },
        },
      ]),
    ),
  };
};
