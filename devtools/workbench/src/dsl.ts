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

export interface Secret {
  readonly _tag: 'Secret';
  readonly name: string;
}

interface WayInputBase {
  readonly folder: string;
  readonly build?: string;
  readonly data?: { readonly folder: string } | { readonly env: string };
}

export interface CommandInput extends WayInputBase {
  readonly command: string;
  readonly serves?: boolean | 'web-app';
  readonly address?: string;
  readonly env?: Readonly<Record<string, string | Reference | Secret>>;
  readonly staticSite?: never;
}

export interface StaticSiteInput extends WayInputBase {
  readonly staticSite: {
    readonly files: string;
    readonly routes?: Readonly<Record<string, string | UrlReference>>;
  };
  readonly env?: Readonly<Record<string, string | Reference>>;
  readonly command?: never;
  readonly serves?: never;
  readonly address?: never;
}

export type WayInput = CommandInput | StaticSiteInput;

type Instances = 'one-per-worktree' | 'many-per-worktree';

export type AppInput =
  | (WayInput & { readonly instances?: Instances; readonly ways?: never })
  | {
      readonly ways: Readonly<Record<string, WayInput>>;
      readonly instances?: Instances;
    };

interface Addresses {
  readonly url: UrlReference;
  readonly port: PortReference;
}

type Serving =
  | { readonly staticSite: object }
  | { readonly serves: true | 'web-app' };

type WaysIn<I> = I extends { readonly ways: infer Ways } ? Ways[keyof Ways] : I;

export type App<I extends AppInput> = {
  readonly _tag: 'App';
  readonly input: I;
} & (I extends { readonly instances: 'many-per-worktree' }
  ? unknown
  : [WaysIn<I>] extends [Serving]
    ? Addresses
    : unknown);

interface AnyApp {
  readonly _tag: 'App';
  readonly input: AppInput;
}

type Apps = Readonly<Record<string, AnyApp>>;

const waysIn = (input: AppInput): ReadonlyArray<readonly [string, WayInput]> =>
  input.ways === undefined ? [['default', input]] : Object.entries(input.ways);

const hasAddress = (input: AppInput) =>
  input.instances !== 'many-per-worktree' &&
  waysIn(input).every(
    ([, { staticSite, serves = false }]) =>
      staticSite !== undefined || serves !== false,
  );

/**
 * Describes one App: the one way it runs, or several `ways` of which the
 * first is the default.
 */
export const app = <const I extends AppInput>(input: I): App<I> => {
  const made: {
    _tag: 'App';
    input: I;
    url?: UrlReference;
    port?: PortReference;
  } = { _tag: 'App', input };
  if (hasAddress(input)) {
    made.url = { _tag: 'Reference', app: made, of: 'url' };
    made.port = { _tag: 'Reference', app: made, of: 'port' };
  }
  return made as App<I>;
};

/** A value the Workbench keeps for the project, given to a program by name. */
export const secret = (name: string): Secret => ({ _tag: 'Secret', name });

const isApp = (one: AnyApp | Apps): one is AnyApp => one._tag === 'App';

interface Listed {
  readonly key: string;
  readonly name: string;
  readonly group: string | null;
  readonly app: AnyApp;
}

const listed = (
  apps: Readonly<Record<string, AnyApp | Apps>>,
): ReadonlyArray<Listed> =>
  Object.entries(apps).flatMap(([name, one]): ReadonlyArray<Listed> =>
    isApp(one)
      ? [{ key: name, name, group: null, app: one }]
      : Object.entries(one).map(([inner, app]) => ({
          key: `${name}/${inner}`,
          name: inner,
          group: name,
          app,
        })),
  );

/** Where the Scenarios of one group of apps are, and how they play. */
export interface ScenarioGroup {
  readonly folder: string;
  /**
   * They play at the same time, on one set of running apps.
   *
   * The apps stay up for the next time. Each Scenario must use people of its
   * own, and change no code.
   */
  readonly together?: boolean;
}

export interface WorkbenchOptions {
  readonly scenarios?: {
    /** By the name of the group of apps they walk through. */
    readonly groups: Readonly<Record<string, ScenarioGroup>>;
    /** Readies the copy of the code they run on. */
    readonly prepare?: string;
  };
}

/**
 * Every App of the project, alone or in a group one level deep, and where the
 * Scenarios of each group are.
 */
export const workbench = (
  apps: Readonly<Record<string, AnyApp | Apps>>,
  { scenarios }: WorkbenchOptions = {},
): typeof Definition.Encoded => {
  const all = listed(apps);
  const keys = new Map<object, string>(all.map(({ app, key }) => [app, key]));
  const named = <G extends string | Reference | Secret>(
    given: Readonly<Record<string, G>> = {},
  ) =>
    Object.fromEntries(
      Object.entries(given).map(([at, one]) => {
        if (typeof one === 'string' || one._tag === 'Secret')
          return [at, one as Exclude<G, Reference>];
        const key = keys.get(one.app);
        if (key === undefined)
          throw new Error(
            `[@kestack/workbench] ${at} takes an app that is not in this workbench: add it to workbench({ … })`,
          );
        return [at, { _tag: 'Reference' as const, app: key, of: one.of }];
      }),
    );
  const written = ([name, way]: readonly [string, WayInput]) => ({
    name,
    folder: way.folder,
    ...(way.build === undefined ? {} : { build: way.build }),
    run:
      way.staticSite === undefined
        ? {
            _tag: 'Command' as const,
            command: way.command,
            serves: way.serves ?? false,
            ...(way.address === undefined ? {} : { address: way.address }),
          }
        : {
            _tag: 'StaticSite' as const,
            files: way.staticSite.files,
            routes: named(way.staticSite.routes),
          },
    env: named(way.env),
    ...(way.data === undefined
      ? {}
      : {
          data:
            'env' in way.data
              ? { _tag: 'Env' as const, env: way.data.env }
              : { _tag: 'Folder' as const, folder: way.data.folder },
        }),
  });
  return {
    apps: Object.fromEntries(
      all.map(({ key, name, group, app: { input } }) => {
        const [first, ...others] = waysIn(input).map(written);
        if (first === undefined)
          throw new Error(`[@kestack/workbench] ${key} has no ways to run`);
        return [
          key,
          {
            name,
            group,
            ways: [first, ...others] as const,
            instances: input.instances ?? 'one-per-worktree',
          },
        ];
      }),
    ),
    ...(scenarios === undefined ? {} : { scenarios }),
  };
};
