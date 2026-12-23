import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import {
  DEFAULT_ENVIRONMENT,
  DEVTOOLS_PATH,
  askedIn,
} from '../../server/rpc/contract/index.ts';
import { DialAsked } from '../../server/rpc/session/contract/index.ts';
import type { TabShape } from '../shape.ts';

export const DEFAULT_DEVTOOLS = DEVTOOLS_PATH;

const SWITCH = 'devtools';

const SWITCHED = '@kestack/devtools-kabuki:token';

const nameKey = (app: string) => `@kestack/devtools-kabuki:${app}:name`;

const savedKey = (app: string) => `@kestack/devtools-kabuki:${app}:devtools`;

const ADJECTIVES = [
  'quiet',
  'brave',
  'calm',
  'eager',
  'gentle',
  'happy',
  'jolly',
  'lucky',
  'merry',
  'nimble',
  'proud',
  'swift',
  'tidy',
  'witty',
  'bold',
  'clever',
] as const;

const ANIMALS = [
  'otter',
  'badger',
  'falcon',
  'heron',
  'lynx',
  'marten',
  'panda',
  'puffin',
  'raven',
  'seal',
  'stoat',
  'tapir',
  'walrus',
  'wombat',
  'yak',
  'zebra',
] as const;

export type Kept =
  | (Pick<Storage, 'getItem' | 'setItem'> &
      Partial<Pick<Storage, 'removeItem'>>)
  | undefined;

export interface Target {
  readonly url: string;
  readonly token?: string;
}

export interface Choosing {
  readonly isBuild: boolean;
  readonly app: string;
  readonly url: string | undefined;
  readonly token: string | undefined;
  readonly page: string;
  readonly kept: Kept;
  readonly saved: Kept;
  readonly show: (page: string) => void;
}

export const readableName = (random: () => number = Math.random): string => {
  const pick = <A>(from: ReadonlyArray<A>) =>
    from[Math.floor(random() * from.length)]!;
  return `${pick(ADJECTIVES)}-${pick(ANIMALS)}`;
};

export const nameFor = (options: {
  readonly app: string;
  readonly page: string;
  readonly given?: string | undefined;
  readonly kept: Kept;
  readonly random?: () => number;
}): string =>
  askedIn(options.page) ??
  options.given ??
  options.kept?.getItem(nameKey(options.app)) ??
  readableName(options.random);

export const keep = (kept: Kept, app: string, name: string): void => {
  try {
    kept?.setItem(nameKey(app), name);
  } catch {
    return;
  }
};

export const tabStorage = (): Kept => {
  try {
    return globalThis.sessionStorage;
  } catch {
    return undefined;
  }
};

export const deviceStorage = (): Kept => {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
};

const takeSwitch = ({ page, kept, show }: Choosing): string | undefined => {
  const url = URL.canParse(page) ? new URL(page) : undefined;
  const given = url?.searchParams.get(SWITCH) || undefined;
  if (url?.searchParams.has(SWITCH)) {
    url.searchParams.delete(SWITCH);
    show(url.toString());
  }
  try {
    if (given !== undefined) kept?.setItem(SWITCHED, given);
    return given ?? kept?.getItem(SWITCHED) ?? undefined;
  } catch {
    return given;
  }
};

export const isSwitched = (
  page: string = globalThis.location?.href ?? '',
  kept: Kept = tabStorage(),
): boolean => {
  const url = URL.canParse(page) ? new URL(page) : undefined;
  if (url?.searchParams.get(SWITCH)) return true;
  try {
    return Boolean(kept?.getItem(SWITCHED));
  } catch {
    return false;
  }
};

const savedTarget = (saved: Kept, app: string): DialAsked => {
  try {
    const read: unknown = JSON.parse(saved?.getItem(savedKey(app)) ?? 'null');
    if (typeof read !== 'object' || read === null) return {};
    const { url, token } = read as Record<string, unknown>;
    return {
      ...(typeof url === 'string' ? { url } : {}),
      ...(typeof token === 'string' ? { token } : {}),
    };
  } catch {
    return {};
  }
};

export const saveTarget = (saved: Kept, app: string, asked: DialAsked) => {
  try {
    if (asked.url === undefined) saved?.removeItem?.(savedKey(app));
    else saved?.setItem(savedKey(app), JSON.stringify(asked));
  } catch {
    return;
  }
};

export const chooseTarget = (choosing: Choosing): Target | null => {
  const switched = takeSwitch(choosing);
  if (choosing.isBuild && switched === undefined) return null;
  const saved = savedTarget(choosing.saved, choosing.app);
  const url = choosing.url ?? saved.url ?? DEFAULT_DEVTOOLS;
  const token = choosing.token ?? switched ?? saved.token;
  return token === undefined ? { url } : { url, token };
};

const showPage = (page: string) =>
  globalThis.history?.replaceState(globalThis.history.state, '', page);

export const choose = (self: SelfOf<typeof TabShape>) =>
  Effect.gen(function* () {
    const { model, state } = yield* self.get;
    if (state._tag !== 'Choosing' || model.served === null) return;
    const app = model.served.app.name;
    const { asked, page, isBuild } = state;
    const isPage = model.served.kind === 'Page';
    const kept = isPage ? tabStorage() : undefined;
    const target = chooseTarget({
      isBuild,
      app,
      url: asked.url,
      token: asked.token,
      page,
      kept,
      saved: isPage ? deviceStorage() : undefined,
      show: showPage,
    });
    if (target === null) return yield* self.send({ _tag: 'Unswitched' });
    const name = nameFor({ app, page, given: asked.name, kept });
    keep(kept, app, name);
    yield* self.send({
      _tag: 'Chosen',
      name,
      url: target.url,
      token: target.token ?? null,
      environment:
        asked.environment || globalThis.location?.host || DEFAULT_ENVIRONMENT,
    });
  });

export const keepName = Command.make('keepName', {
  args: { app: Schema.String, name: Schema.String },
  run: ({ app, name }) => Effect.sync(() => keep(tabStorage(), app, name)),
});

export const saveDialed = Command.make('saveDialed', {
  args: { app: Schema.String, ...DialAsked.fields },
  run: ({ app, ...asked }) =>
    Effect.sync(() => saveTarget(deviceStorage(), app, asked)),
});
