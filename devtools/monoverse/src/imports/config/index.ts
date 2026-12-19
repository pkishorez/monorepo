export const configFile = 'monoverse.json';

export const readConfig = (text: string): ConfigResult => {
  let json: unknown;
  try {
    json = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch (cause) {
    return invalid(1, `is not JSON: ${(cause as Error).message}`);
  }
  if (!isObject(json)) return invalid(1, 'must be an object.');
  const line = lineIn(text);
  const unknown = Object.keys(json).find((key) => !keys.includes(key));
  if (unknown !== undefined)
    return invalid(
      line(unknown),
      `has "${unknown}", which is not one of its keys: ${keys.slice(1).join(', ')}.${replaced[unknown] ?? ''}`,
    );
  try {
    return {
      ok: true,
      config: {
        covers: coversIn(json.covers, line),
        exports: entriesIn('exports', json.exports, line),
        folders: entriesIn('folders', json.folders, line),
        exceptions: exceptionsIn(json.exceptions, line),
      },
    };
  } catch (cause) {
    if (cause instanceof Invalid) return invalid(cause.line, cause.message);
    throw cause;
  }
};

export interface Config {
  readonly covers: Covers | undefined;
  readonly exports: readonly Entry[];
  readonly folders: readonly Entry[];
  readonly exceptions: readonly Exception[];
}
export interface Covers {
  readonly globs: readonly string[];
  readonly line: number;
}
export interface Entry {
  readonly key: string;
  readonly for: For;
  readonly why: string | undefined;
  readonly line: number;
}
export type For = '*' | readonly string[];
export interface Exception {
  readonly from: string;
  readonly to: string;
  readonly why: string;
  readonly line: number;
}
export type ConfigResult =
  | { readonly ok: true; readonly config: Config }
  | { readonly ok: false; readonly line: number; readonly message: string };

const keys = ['$schema', 'covers', 'exports', 'folders', 'exceptions'];

const replaced: Readonly<Record<string, string>> = {
  sourceRoots: ' Rename it to "covers".',
  preset:
    ' Presets are gone: list who may import each folder under "folders", and each export under "exports".',
};

class Invalid extends Error {
  readonly line: number;
  constructor(line: number, message: string) {
    super(message);
    this.line = line;
  }
}

const invalid = (line: number, message: string): ConfigResult => ({
  ok: false,
  line,
  message: `monoverse.json ${message}`,
});

type Json = Readonly<Record<string, unknown>>;

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isText = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '';

const isTexts = (value: unknown): value is readonly string[] =>
  Array.isArray(value) && value.length > 0 && value.every(isText);

const coversIn = (
  value: unknown,
  line: (key: string) => number,
): Covers | undefined => {
  if (value === undefined) return undefined;
  if (!isTexts(value))
    throw new Invalid(
      line('covers'),
      '"covers" must be a list of folder globs; leave it out to cover the whole package.',
    );
  return { globs: value, line: line('covers') };
};

const entriesIn = (
  name: 'exports' | 'folders',
  value: unknown,
  line: (key: string) => number,
): readonly Entry[] => {
  if (value === undefined) return [];
  if (!isObject(value))
    throw new Invalid(line(name), `"${name}" must be an object.`);
  return Object.entries(value).map(([key, given]): Entry => {
    const at = line(key);
    const shape = `"${name}"."${key}" must be "*", a list of ${name === 'exports' ? 'packages' : 'folders'}, or { "for": …, "why": "…" }.`;
    if (given === '*' || isTexts(given))
      return { key, for: given, why: undefined, line: at };
    if (!isObject(given)) throw new Invalid(at, shape);
    const extra = Object.keys(given).find((k) => k !== 'for' && k !== 'why');
    if (extra !== undefined) throw new Invalid(at, shape);
    const { for: who, why } = given;
    if (who !== '*' && !isTexts(who)) throw new Invalid(at, shape);
    if (why !== undefined && !isText(why))
      throw new Invalid(at, `"${name}"."${key}".why must say why, in words.`);
    return { key, for: who, why, line: at };
  });
};

const exceptionsIn = (
  value: unknown,
  line: (key: string, nth?: number) => number,
): readonly Exception[] => {
  if (value === undefined) return [];
  if (!Array.isArray(value))
    throw new Invalid(line('exceptions'), '"exceptions" must be a list.');
  const seen = new Map<string, number>();
  return value.map((given: unknown, index): Exception => {
    const shape = `"exceptions"[${index}] must be { "from": "…", "to": "…", "why": "…" }.`;
    if (!isObject(given)) throw new Invalid(line('exceptions'), shape);
    const { from, to, why } = given;
    const extra = Object.keys(given).find(
      (k) => !['from', 'to', 'why'].includes(k),
    );
    if (!isText(from) || !isText(to) || extra !== undefined)
      throw new Invalid(line('exceptions'), shape);
    const nth = (seen.get(from) ?? 0) + 1;
    seen.set(from, nth);
    const at = line(from, nth);
    if (!isText(why))
      throw new Invalid(
        at,
        `"exceptions"[${index}] needs "why": an exception says why the rule bends here.`,
      );
    return { from, to, why, line: at };
  });
};

const lineIn =
  (text: string) =>
  (key: string, nth = 1): number => {
    const quoted = JSON.stringify(key);
    let at = -1;
    for (let i = 0; i < nth; i++) {
      at = text.indexOf(quoted, at + 1);
      if (at === -1) return 1;
    }
    return text.slice(0, at).split('\n').length;
  };
