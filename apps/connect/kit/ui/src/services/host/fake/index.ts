import { Effect, Layer, Queue, Stream, SubscriptionRef } from 'effect';
import type {
  LinkAsked,
  LinkGiven,
} from '@kestack/connect-plugin-contract/shared';
import {
  type CallAsked,
  type CallFailed,
  type Computer,
  type ComputersState,
  type DownloadPiece,
  type Encoded,
  type FileAsked,
  FileNotFound,
  type FilePart,
  type FileToSave,
  HostRefused,
  isOutsideLink,
  type InstalledPage,
  type Insets,
  type PageState,
  type PageUpdate,
  type PageVersion,
  type PhoneDownload,
  type PhoneOffers,
  type SettingsPlace,
  type SharedLink,
  type Storage,
  type Theme,
  type Tidied,
  type TidyAsked,
  type TidyPlan,
  type Touch,
  zeroInsets,
} from '@kestack/connect-host-contract';
import { type AgentHost, Host, type Note } from '../contract/index.js';

export { FAKE_MODELS, fakeAgent } from './agent.js';

const noAgentYet = Effect.fail(
  new HostRefused({ why: 'This fake has no agent' }),
);

export const noAgent: AgentHost = {
  choices: Effect.succeed([]),
  chats: Effect.succeed([]),
  start: () => Stream.fail(new HostRefused({ why: 'This fake has no agent' })),
  send: () => Stream.fail(new HostRefused({ why: 'This fake has no agent' })),
  open: () => Stream.fail(new HostRefused({ why: 'This fake has no agent' })),
  respond: () => noAgentYet,
  cancel: () => noAgentYet,
  notes: () => Effect.succeed({ skill: null, learnings: '' }),
};

interface Held {
  readonly insets: Insets;
  readonly screen: Insets;
  readonly theme: Theme;
  readonly version: PageVersion | null;
  readonly installed: InstalledPage | null;
  readonly update: PageUpdate | null;
  readonly downloads: ReadonlyArray<PhoneDownload>;
  readonly links: ReadonlyArray<SharedLink>;
  readonly computers: Omit<ComputersState, 'account'> & {
    readonly account: string | null;
  };
}

const pageOf = (held: Held): PageState => ({
  insets: held.insets,
  screen: held.screen,
  theme: held.theme,
  version: held.version,
  installed: held.installed,
  ...(held.update === null ? {} : { update: held.update }),
});

const askedOf = (
  state: SubscriptionRef.SubscriptionRef<Held>,
  asked: Array<'check' | 'update'>,
  what: 'check' | 'update',
) =>
  Effect.flatMap(SubscriptionRef.get(state), (now) =>
    now.installed === null
      ? Effect.fail(new HostRefused({ why: 'No page is installed here' }))
      : Effect.sync(() => void asked.push(what)),
  );

const noCalls = (asked: CallAsked) =>
  new HostRefused({ why: `This fake host calls nothing: ${asked.action}` });

export const fakeHost = (
  options: FakeHostOptions = {},
): { readonly layer: Layer.Layer<Host>; readonly host: FakeHost } => {
  const offers: PhoneOffers = {
    feel: true,
    notify: true,
    download: false,
    links: true,
    ...options.offers,
  };
  const insets = options.insets ?? zeroInsets;
  const state = Effect.runSync(
    SubscriptionRef.make<Held>({
      insets,
      screen: insets,
      theme: 'light',
      version: options.version ?? null,
      installed: options.installed ?? null,
      update: options.update ?? null,
      downloads: [],
      links: [],
      computers: {
        account: options.account ?? null,
        storage: options.storage ?? 'ephemeral',
        computers: options.computers ?? [],
      },
    }),
  );
  const tidies = Effect.runSync(Queue.unbounded<TidyAsked>());
  const felt: Array<Touch> = [];
  const notified: Array<Note> = [];
  const taken: Array<string> = [];
  const fills: Array<boolean> = [];
  const removed: Array<string> = [];
  const asked: Array<'check' | 'update'> = [];
  const settings: Array<SettingsPlace> = [];
  const tidied: Array<Tidied> = [];
  const restarted: Array<string> = [];
  const opened: Array<string> = [];
  const saved: Array<FileToSave> = [];
  let readyCount = 0;
  let shared = 0;
  let tidyCount = 0;
  const changes = SubscriptionRef.changes(state);

  return {
    host: {
      felt,
      notified,
      taken,
      fills,
      removed,
      asked,
      settings,
      tidied,
      restarted,
      opened,
      saved,
      setUpdate: (update) =>
        SubscriptionRef.update(state, (now) => ({ ...now, update })),
      setInstalled: (installed) =>
        SubscriptionRef.update(state, (now) => ({ ...now, installed })),
      setVersion: (version) =>
        SubscriptionRef.update(state, (now) => ({ ...now, version })),
      readied: () => readyCount,
      share: (url) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          links: [
            ...now.links,
            { id: `fake-link-${(shared += 1)}`, url, at: Date.now() },
          ],
        })),
      setInsets: (insets, screen = insets) =>
        SubscriptionRef.update(state, (now) => ({ ...now, insets, screen })),
      setDownload: (download) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          downloads: [
            ...now.downloads.filter(({ id }) => id !== download.id),
            download,
          ],
        })),
      setComputers: (change) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          computers: { ...now.computers, ...change },
        })),
      tidy: (plan) =>
        Queue.offer(tidies, { id: `fake-tidy-${(tidyCount += 1)}`, plan }),
    },
    layer: Layer.succeed(
      Host,
      Host.of({
        computers: changes.pipe(
          Stream.flatMap(({ computers }) =>
            computers.account === null
              ? Stream.empty
              : Stream.make({ ...computers, account: computers.account }),
          ),
          Stream.changesWith(
            (one, other) => JSON.stringify(one) === JSON.stringify(other),
          ),
        ),
        storage: Effect.succeed(options.storage ?? 'ephemeral'),
        call: (asked) => options.onCall?.(asked) ?? Effect.fail(noCalls(asked)),
        stream: (asked) =>
          options.onStream?.(asked) ?? Stream.fail(noCalls(asked)),
        restart: (computer) =>
          Effect.andThen(
            Effect.sync(() => void restarted.push(computer)),
            options.onRestart?.(computer) ?? Effect.void,
          ),
        readFile: (asked) =>
          options.onReadFile?.(asked) ??
          Stream.fail(new FileNotFound({ path: asked.path })),
        fileLink: (asked) =>
          options.onFileLink?.(asked) ??
          Effect.succeed({
            url: `fake-files://${asked.computer}/${encodeURI(asked.path)}`,
            until: Number.MAX_SAFE_INTEGER,
          }),
        agent: options.agent ?? noAgent,
        page: changes.pipe(Stream.map(pageOf)),
        offers: Effect.succeed(offers),
        ready: Effect.sync(() => {
          readyCount += 1;
        }),
        setFills: (value) => Effect.sync(() => void fills.push(value)),
        openSettings: (place) => Effect.sync(() => void settings.push(place)),
        feel: (touch) => Effect.sync(() => void felt.push(touch)),
        notify: (note) => Effect.sync(() => void notified.push(note)),
        links: Stream.suspend(() => {
          const seen = new Set<string>();
          return changes.pipe(
            Stream.flatMap(({ links }) =>
              Stream.fromIterable(links.filter((link) => !seen.has(link.id))),
            ),
            Stream.tap((link) => Effect.sync(() => void seen.add(link.id))),
          );
        }),
        takeLink: (id) =>
          Effect.andThen(
            Effect.sync(() => void taken.push(id)),
            SubscriptionRef.update(state, (now) => ({
              ...now,
              links: now.links.filter((link) => link.id !== id),
            })),
          ),
        downloads: changes.pipe(Stream.map((now) => now.downloads)),
        download: (input) =>
          options.onDownload !== undefined
            ? options.onDownload(input)
            : Effect.fail(new HostRefused({ why: 'No fake download handler' })),
        readDownload: (input) =>
          options.onReadDownload !== undefined
            ? options.onReadDownload(input)
            : Effect.fail(new HostRefused({ why: 'No fake download reader' })),
        removeDownload: (id) =>
          Effect.andThen(
            Effect.sync(() => void removed.push(id)),
            SubscriptionRef.update(state, (now) => ({
              ...now,
              downloads: now.downloads.filter((each) => each.id !== id),
            })),
          ),
        openLink: (url) =>
          isOutsideLink(url)
            ? Effect.sync(() => void opened.push(url))
            : Effect.fail(
                new HostRefused({ why: 'Only an http or https link opens' }),
              ),
        saveFile: (file) => Effect.sync(() => void saved.push(file)),
        installed: changes.pipe(
          Stream.map((now) => now.installed),
          Stream.changes,
        ),
        checkForUpdate: askedOf(state, asked, 'check'),
        updateNow: askedOf(state, asked, 'update'),
        tidy: Stream.fromQueue(tidies),
        tidied: (answer) => Effect.sync(() => void tidied.push(answer)),
      }),
    ),
  };
};

export interface FakeHost {
  readonly felt: ReadonlyArray<Touch>;
  readonly notified: ReadonlyArray<Note>;
  readonly taken: ReadonlyArray<string>;
  readonly fills: ReadonlyArray<boolean>;
  readonly readied: () => number;
  readonly share: (url: string) => Effect.Effect<void>;
  readonly setInsets: (insets: Insets, screen?: Insets) => Effect.Effect<void>;
  readonly setDownload: (download: PhoneDownload) => Effect.Effect<void>;
  readonly setComputers: (
    change: Partial<ComputersState>,
  ) => Effect.Effect<void>;
  readonly setVersion: (version: PageVersion | null) => Effect.Effect<void>;
  readonly removed: ReadonlyArray<string>;
  readonly asked: ReadonlyArray<'check' | 'update'>;
  readonly settings: ReadonlyArray<SettingsPlace>;
  readonly tidied: ReadonlyArray<Tidied>;
  readonly restarted: ReadonlyArray<string>;
  readonly opened: ReadonlyArray<string>;
  readonly saved: ReadonlyArray<FileToSave>;
  readonly setUpdate: (update: PageUpdate | null) => Effect.Effect<void>;
  readonly tidy: (plan: TidyPlan) => Effect.Effect<boolean>;
  readonly setInstalled: (
    installed: InstalledPage | null,
  ) => Effect.Effect<void>;
}

export interface FakeHostOptions {
  readonly agent?: AgentHost;
  readonly account?: string;
  readonly storage?: Storage;
  readonly computers?: ReadonlyArray<Computer>;
  readonly offers?: Partial<PhoneOffers>;
  readonly insets?: Insets;
  readonly version?: PageVersion | null;
  readonly installed?: InstalledPage | null;
  readonly update?: PageUpdate | null;
  readonly onRestart?: (computer: string) => Effect.Effect<void, HostRefused>;
  readonly onCall?: (
    asked: CallAsked,
  ) => Effect.Effect<Encoded, CallFailed | HostRefused>;
  readonly onStream?: (
    asked: CallAsked,
  ) => Stream.Stream<Encoded, CallFailed | HostRefused>;
  readonly onReadFile?: (
    asked: FileAsked,
  ) => Stream.Stream<FilePart, FileNotFound | HostRefused>;
  readonly onFileLink?: (
    asked: LinkAsked,
  ) => Effect.Effect<LinkGiven, FileNotFound | HostRefused>;
  readonly onDownload?: (input: {
    readonly id: string;
    readonly url: string;
    readonly title: string;
  }) => Effect.Effect<void, HostRefused>;
  readonly onReadDownload?: (input: {
    readonly id: string;
    readonly offset: number;
    readonly length: number;
  }) => Effect.Effect<DownloadPiece, HostRefused>;
}

export type { FakeAgentComputer, FakeAgentOptions } from './agent.js';
