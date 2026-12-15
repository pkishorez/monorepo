import { posix } from 'node:path';
import type { ContractsRule } from './contracts/index.ts';
import type { ImportsRule } from './imports/index.ts';
import { isInside } from '../../shared/tree/index.ts';

export const configFile = 'monoverse.json';

const replicas = '{replica,**/!(services|capabilities)/replica}/**';

export const presets: Readonly<Record<PresetName, Rules>> = {
  default: {
    imports: { doors: ['shared', 'contract'] },
    contracts: { folders: ['contract'] },
  },
  kabuki: {
    imports: {
      doors: [
        'logic/shared',
        'view/shared',
        'children/shared',
        'capabilities/*/contract',
        'services/*/contract',
        'replica',
        'server/rpc/contract',
        'server/rpc/*/contract',
        'server/db',
        'http/*/contract',
        'mcp/*/contract',
      ],
      trees: ['stories'],
    },
    contracts: {
      folders: ['capabilities/*/contract', 'services/*/contract'],
      required: ['services/*/contract'],
    },
    restrictions: [
      {
        from: '**/logic/**',
        to: 'react',
        reason: 'logic/ is pure and imports no React; components go in view/.',
      },
      {
        from: replicas,
        to: 'react',
        reason:
          'replica/ says what is kept and how it syncs, and draws nothing; components go in view/.',
      },
      {
        from: replicas,
        to: '@kestack/replica-toolkit/{opfs,idb,memory}',
        reason:
          'replica/ never names its storage: the entry file picks it, so real, fake and tests run the same definitions.',
      },
      {
        from: '**',
        to: '**/actor-*/**/replica/**',
        reason:
          "replica/ sits at the app's or a feature's root. A query one Actor reads goes in its logic/shared/shape.ts.",
      },
    ],
  },
};

export const parseConfig = (text: string): ConfigResult => {
  let json: unknown;
  try {
    json = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch (cause) {
    return fail(`is not JSON: ${(cause as Error).message}`);
  }
  try {
    return { ok: true, config: readConfig(json) };
  } catch (cause) {
    if (cause instanceof Invalid) return fail(cause.message);
    throw cause;
  }
};

export const matches = (path: string, glob: string): boolean =>
  posix.matchesGlob(path, glob) ||
  posix.matchesGlob(path, `${glob}/**`) ||
  (glob.endsWith('/**') && posix.matchesGlob(path, glob.slice(0, -3)));

export const areaOf = (config: Config, path: string): Area | undefined =>
  config.areas.reduce<Area | undefined>(
    (best, area) =>
      holds(area, path) &&
      (best === undefined || area.folder.length > best.folder.length)
        ? area
        : best,
    undefined,
  );

export const isChecked = (config: Config, path: string): boolean =>
  areaOf(config, path) !== undefined &&
  !/\.d\.[cm]?ts$/.test(path) &&
  !/\.min\.[cm]?js$/.test(path) &&
  !config.ignore.some((glob) => matches(path, glob));

export interface Rules {
  readonly imports?: ImportsRule;
  readonly contracts?: ContractsRule;
  readonly restrictions?: readonly Pass[];
}
export interface Pass {
  readonly from: string;
  readonly to: string;
  readonly reason: string;
}
export interface Door {
  readonly path: string;
  readonly reason: string;
}
export interface Area {
  readonly name: string;
  readonly folder: string;
  readonly rules: Rules;
  readonly doors: readonly Door[];
  readonly exceptions: readonly Pass[];
  readonly restrictions: readonly Pass[];
}
export interface Config {
  readonly ignore: readonly string[];
  readonly areas: readonly Area[];
}
export type PresetName = 'default' | 'kabuki';
export type ConfigResult =
  | { readonly ok: true; readonly config: Config }
  | { readonly ok: false; readonly error: string };

class Invalid extends Error {}

const fail = (error: string): ConfigResult => ({
  ok: false,
  error: `${configFile} ${error}`,
});

const invalid = (message: string): never => {
  throw new Invalid(message);
};

const holds = (area: Area, path: string): boolean =>
  path === area.folder || isInside(path, area.folder);

const moved: Readonly<Record<string, string>> = {
  sourceRoots:
    'Name each folder it listed as an area: "areas": { "src": { "preset": "default" } }.',
  preset: 'Give it to each area: "areas": { "src": { "preset": … } }.',
  rules: 'Give them to each area: "areas": { "src": { "rules": … } }.',
  doors:
    'List each door in the area that holds it, with its reason: "areas": { "src": { "doors": [{ "path": …, "reason": … }] } }.',
  exceptions:
    'List each one in the area its "from" is in: "areas": { "src": { "exceptions": […] } }.',
  restrictions:
    'List each one in the area its "from" is in: "areas": { "src": { "restrictions": […] } }.',
};

const readConfig = (json: unknown): Config => {
  const top = object(json, 'the file');
  const old = Object.keys(top).find((key) => Object.hasOwn(moved, key));
  if (old !== undefined)
    invalid(
      `has "${old}" at the top, where it no longer belongs. ${moved[old]}`,
    );
  keys(top, ['$schema', 'ignore', 'areas'], '');
  if (top.areas === undefined) invalid('needs "areas".');
  const areas = Object.entries(object(top.areas, '"areas"')).map(
    ([name, given]) => readArea(name, given),
  );
  if (areas.length === 0) invalid('"areas" must name at least one folder.');
  for (const [i, area] of areas.entries()) {
    const twin = areas.slice(0, i).find((a) => a.folder === area.folder);
    if (twin !== undefined)
      invalid(`"areas" has "${twin.name}" and "${area.name}", one folder.`);
  }
  const config = {
    ignore:
      top.ignore === undefined ? [] : strings(top.ignore, 'ignore').map(glob),
    areas,
  };
  for (const area of areas) {
    area.doors.forEach(({ path }, i) =>
      held(config, area, path, `doors[${i}].path`, path),
    );
    for (const key of ['exceptions', 'restrictions'] as const)
      area[key].forEach(({ from }, i) =>
        held(config, area, fixedPart(from), `${key}[${i}].from`, from),
      );
  }
  return config;
};

const readArea = (name: string, value: unknown): Area => {
  const at = `areas.${name}`;
  const given = object(value, `"${at}"`);
  keys(
    given,
    ['preset', 'rules', 'doors', 'exceptions', 'restrictions'],
    `${at}.`,
  );
  if (Object.hasOwn(given, 'preset') === Object.hasOwn(given, 'rules'))
    invalid(`"${at}" needs exactly one of "preset" and "rules".`);
  const read = Object.hasOwn(given, 'preset')
    ? preset(given.preset, `${at}.preset`)
    : rules(given.rules, `${at}.rules`);
  if (given.doors !== undefined && read.imports === undefined)
    invalid(`"${at}" has "doors", but its rules have no imports rule to open.`);
  return {
    name,
    folder: folder(name),
    rules: read,
    doors: doors(given.doors, `${at}.doors`),
    exceptions: passes(given.exceptions, `${at}.exceptions`),
    restrictions: passes(given.restrictions, `${at}.restrictions`),
  };
};

const fixedPart = (from: string): string => {
  const parts = from.split('/');
  const end = parts.findIndex((part) => /[*?[\]{}()!]/.test(part));
  return (end === -1 ? parts : parts.slice(0, end)).join('/');
};

const held = (
  config: Config,
  area: Area,
  path: string,
  key: string,
  written: string,
): void => {
  const owner = areaOf(config, path);
  if (owner === area) return;
  invalid(
    `"areas.${area.name}.${key}" is "${written}", which is not in the area "${area.name}". ${
      owner === undefined
        ? 'No area holds it.'
        : `Move it to the area "${owner.name}".`
    }`,
  );
};

const doors = (value: unknown, what: string): readonly Door[] =>
  entries(value, what).map(({ at, given }) => {
    const entry = object(
      given,
      `"${at}", a door's { "path": …, "reason": … },`,
    );
    keys(entry, ['path', 'reason'], `${at}.`);
    const { path } = entry;
    const clean =
      typeof path === 'string'
        ? path.replace(/^(\.\/)+/, '').replace(/\/+$/, '')
        : '';
    if (
      clean === '' ||
      clean === '.' ||
      clean.startsWith('/') ||
      clean.split('/').includes('..') ||
      clean.includes('*')
    )
      invalid(
        `"${at}.path" must be one module folder or source file inside the package, such as "src/core" or "src/plugin.ts".`,
      );
    return { path: clean, reason: why(entry, at) };
  });

const entries = (
  value: unknown,
  what: string,
): ReadonlyArray<{ readonly at: string; readonly given: unknown }> => {
  if (value === undefined) return [];
  if (!Array.isArray(value)) return invalid(`"${what}" must be a list.`);
  return value.map((given: unknown, i) => ({ at: `${what}[${i}]`, given }));
};

const why = (entry: Record<string, unknown>, at: string): string => {
  const { reason } = entry;
  return typeof reason === 'string' && reason.trim() !== ''
    ? reason
    : invalid(`"${at}.reason" must say why.`);
};

const glob = (entry: string): string =>
  entry.replace(/^(\.\/)+/, '').replace(/\/+$/, '/**');

const passes = (value: unknown, what: string): readonly Pass[] =>
  entries(value, what).map(({ at, given }) => {
    const entry = object(given, `"${at}"`);
    keys(entry, ['from', 'to', 'reason'], `${at}.`);
    const path = (key: 'from' | 'to'): string => {
      const text = entry[key];
      if (typeof text !== 'string' || text.trim() === '')
        return invalid(`"${at}.${key}" must be a glob.`);
      if (text.startsWith('/') || text.split('/').includes('..'))
        invalid(
          `"${at}.${key}" is "${text}", which is not inside the package.`,
        );
      return glob(text);
    };
    const reason = why(entry, at);
    return { from: path('from'), to: path('to'), reason };
  });

const preset = (value: unknown, at: string): Rules => {
  if (typeof value === 'string' && Object.hasOwn(presets, value))
    return presets[value as PresetName];
  return invalid(
    `"${at}" is ${JSON.stringify(value)}; use one of ${Object.keys(presets)
      .map((name) => `"${name}"`)
      .join(', ')}.`,
  );
};

const rules = (value: unknown, at: string): Rules => {
  const given = object(value, `"${at}"`);
  keys(given, ['imports', 'contracts'], `${at}.`);
  const patterns = (list: unknown, what: string) =>
    strings(list, `${at}.${what}`).map(pattern);
  const result: { imports?: ImportsRule; contracts?: ContractsRule } = {};
  if (given.imports !== undefined) {
    const imports = object(given.imports, `"${at}.imports"`);
    keys(imports, ['doors', 'trees'], `${at}.imports.`);
    result.imports = {
      doors: patterns(imports.doors, 'imports.doors'),
      ...(imports.trees === undefined
        ? {}
        : { trees: patterns(imports.trees, 'imports.trees') }),
    };
  }
  if (given.contracts !== undefined) {
    const contracts = object(given.contracts, `"${at}.contracts"`);
    keys(contracts, ['folders', 'required'], `${at}.contracts.`);
    result.contracts = {
      folders: patterns(contracts.folders, 'contracts.folders'),
      ...(contracts.required === undefined
        ? {}
        : { required: patterns(contracts.required, 'contracts.required') }),
    };
  }
  return result;
};

const folder = (entry: string): string => {
  if (
    entry.trim() === '' ||
    entry.startsWith('/') ||
    entry.split('/').includes('..')
  )
    invalid(`"areas" has "${entry}", which is not inside the package.`);
  const clean = posix.normalize(entry).replace(/\/$/, '');
  return clean === '.' ? '' : clean;
};

const pattern = (entry: string): string => {
  const clean = entry.replace(/^(\.\/)+/, '').replace(/\/+$/, '');
  if (clean === '' || clean.startsWith('/') || clean.split('/').includes('..'))
    invalid(
      `"${entry}" is not a folder path; write a door, tree or contract folder from the folder that owns it, such as "shared" or "services/*/contract".`,
    );
  return clean;
};

const object = (value: unknown, what: string): Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : invalid(`${what} must be an object.`);

const keys = (
  value: Record<string, unknown>,
  allowed: readonly string[],
  at: string,
): void => {
  const unknown = Object.keys(value).find((key) => !allowed.includes(key));
  if (unknown !== undefined)
    invalid(
      `has "${at}${unknown}", which it does not know. It knows ${allowed
        .map((key) => `"${at}${key}"`)
        .join(', ')}.`,
    );
};

const strings = (value: unknown, what: string): readonly string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string')
    ? value
    : invalid(`"${what}" must be a list of strings.`);
