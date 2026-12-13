import { Effect, Layer, Stream, SubscriptionRef } from 'effect';
import {
  type DownloadPiece,
  HostRefused,
  type HostState,
  type InstalledPage,
  type Insets,
  type PhoneDownload,
  type PhoneOffers,
  type SettingsPlace,
  type SharedLink,
  type Touch,
  zeroInsets,
} from '@kestack/connect-protocol/frame';
import type { PageAt } from '@kestack/connect-protocol/forward';
import {
  type AgentHost,
  type DoorFetch,
  Host,
  type Note,
} from '../contract/index.js';

export { FAKE_MODELS, fakeAgent } from './agent.js';

const noDoor: DoorFetch = async (path) =>
  Response.json(
    { why: `The fake host has no door for ${path}.` },
    { status: 503 },
  );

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

const askedOf = (
  state: SubscriptionRef.SubscriptionRef<HostState>,
  asked: Array<'check' | 'update'>,
  what: 'check' | 'update',
) =>
  Effect.flatMap(SubscriptionRef.get(state), (now) =>
    (now.installed ?? null) === null
      ? Effect.fail(new HostRefused({ why: 'No page is installed here' }))
      : Effect.sync(() => void asked.push(what)),
  );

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
  const state = Effect.runSync(
    SubscriptionRef.make<HostState>({
      insets: options.insets ?? zeroInsets,
      offers,
      downloads: [],
      links: [],
      ...(options.account === undefined ? {} : { account: options.account }),
      installed: options.installed ?? null,
    }),
  );
  const felt: Array<Touch> = [];
  const notified: Array<Note> = [];
  const taken: Array<string> = [];
  const fills: Array<boolean> = [];
  const removed: Array<string> = [];
  const asked: Array<'check' | 'update'> = [];
  const settings: Array<SettingsPlace> = [];
  let readyCount = 0;
  let shared = 0;

  return {
    host: {
      felt,
      notified,
      taken,
      fills,
      removed,
      asked,
      settings,
      setInstalled: (installed) =>
        SubscriptionRef.update(state, (now) => ({ ...now, installed })),
      readied: () => readyCount,
      share: (url) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          links: [
            ...now.links,
            { id: `fake-link-${(shared += 1)}`, url, at: Date.now() },
          ],
        })),
      setInsets: (insets) =>
        SubscriptionRef.update(state, (now) => ({ ...now, insets })),
      setDownload: (download) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          downloads: [
            ...now.downloads.filter(({ id }) => id !== download.id),
            download,
          ],
        })),
    },
    layer: Layer.succeed(
      Host,
      Host.of({
        framed: options.framed ?? false,
        agent: options.agent ?? noAgent,
        fetch: options.fetch ?? noDoor,
        page: Effect.succeed(options.page ?? null),
        state: SubscriptionRef.changes(state),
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
          return SubscriptionRef.changes(state).pipe(
            Stream.flatMap(({ links }) =>
              Stream.fromIterable(
                links.filter((link: SharedLink) => !seen.has(link.id)),
              ),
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
        downloads: SubscriptionRef.changes(state).pipe(
          Stream.map((now) => now.downloads),
        ),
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
        installed: SubscriptionRef.changes(state).pipe(
          Stream.map((now) => now.installed ?? null),
          Stream.changes,
        ),
        checkForUpdate: askedOf(state, asked, 'check'),
        updateNow: askedOf(state, asked, 'update'),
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
  readonly setInsets: (insets: Insets) => Effect.Effect<void>;
  readonly setDownload: (download: PhoneDownload) => Effect.Effect<void>;
  readonly removed: ReadonlyArray<string>;
  readonly asked: ReadonlyArray<'check' | 'update'>;
  readonly settings: ReadonlyArray<SettingsPlace>;
  readonly setInstalled: (
    installed: InstalledPage | null,
  ) => Effect.Effect<void>;
}

export interface FakeHostOptions {
  readonly framed?: boolean;
  readonly agent?: AgentHost;
  readonly account?: string;
  readonly fetch?: DoorFetch;
  readonly page?: PageAt | null;
  readonly offers?: Partial<PhoneOffers>;
  readonly insets?: Insets;
  readonly installed?: InstalledPage | null;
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
