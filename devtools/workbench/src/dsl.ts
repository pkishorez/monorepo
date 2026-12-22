import type { Definition } from './definition.ts';

export interface Reference {
  readonly _tag: 'Reference';
  readonly app: object;
  readonly of: 'url' | 'port';
}

export interface UrlReference extends Reference {
  readonly of: 'url';
}

export interface PortReference extends Reference {
  readonly of: 'port';
}

type Env = Readonly<Record<string, string | Reference>>;

export interface CommandInput {
  readonly run: {
    readonly folder: string;
    readonly build?: string;
    readonly command: string;
    readonly serves?: boolean;
  };
  readonly staticSite?: never;
  readonly env?: Env;
  readonly instances?: { readonly many: { readonly state?: string } };
}

export interface StaticSiteInput {
  readonly staticSite: {
    readonly folder: string;
    readonly build: string;
    readonly files: string;
    readonly routes?: Readonly<Record<string, string | UrlReference>>;
  };
  readonly run?: never;
  readonly env?: Env;
  readonly instances?: never;
}

export type AppInput = CommandInput | StaticSiteInput;

interface Addresses {
  readonly url: UrlReference;
  readonly port: PortReference;
}

export type App<I extends AppInput> = { readonly input: I } & (I extends {
  readonly instances: object;
}
  ? unknown
  : I extends
        | { readonly staticSite: object }
        | { readonly run: { readonly serves: true } }
    ? Addresses
    : unknown);

const hasAddress = ({ run, instances }: AppInput) =>
  instances === undefined && (run === undefined || run.serves === true);

export const app = <const I extends AppInput>(input: I): App<I> => {
  const made: { input: I; url?: UrlReference; port?: PortReference } = {
    input,
  };
  if (hasAddress(input)) {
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
  const named = (given: Env = {}) =>
    Object.fromEntries(
      Object.entries(given).map(([key, taken]) => [
        key,
        typeof taken === 'string'
          ? taken
          : {
              _tag: 'Reference' as const,
              app: nameOfTarget(key, taken.app),
              of: taken.of,
            },
      ]),
    );
  return {
    apps: Object.fromEntries(
      Object.entries(apps).map(([name, { input }]) => [
        name,
        {
          run:
            input.run === undefined
              ? {
                  _tag: 'StaticSite' as const,
                  ...input.staticSite,
                  routes: named(input.staticSite.routes),
                }
              : {
                  _tag: 'Command' as const,
                  ...input.run,
                  serves: input.run.serves ?? false,
                },
          env: named(input.env),
          instances:
            input.instances === undefined
              ? { _tag: 'One' as const }
              : { _tag: 'Many' as const, ...input.instances.many },
        },
      ]),
    ),
  };
};
