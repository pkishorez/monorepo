import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { HostRefused } from '@kestack/connect-protocol/frame';
import { Fake } from '@kestack/kabuki/fake';
import {
  type Kept,
  type PageAt,
  PageRefused,
  Pages,
} from '../contract/index.ts';

const HUB = 'https://connect.kishore.app';

const Host = Schema.Literals(['answering', 'slow', 'unreachable']);

const Download = Schema.Literals(['works', 'slow', 'fails']);

const FIRST_VERSION = '1.0.0';

const PagesFakeState = Schema.Struct({
  host: Host,
  back: Schema.NullOr(Schema.String),
  opened: Schema.NullOr(Schema.String),
  phone: Schema.Boolean,
  download: Download,
  doors: Schema.Record(Schema.String, Schema.String),
  kept: Schema.Record(
    Schema.String,
    Schema.Struct({ version: Schema.String, installedAt: Schema.Finite }),
  ),
});
type PagesFakeState = typeof PagesFakeState.Type;

type Ref = SubscriptionRef.SubscriptionRef<PagesFakeState>;

const escaped = (text: string) =>
  text.replace(/[&<>"]/g, (found) => `&#${found.charCodeAt(0)};`);

const placeholderOf = (plugin: string, version: string | null = null) => {
  const name = escaped(plugin);
  const kept =
    version === null
      ? ''
      : `<p>Version ${escaped(version)}, kept on this phone.</p>`;
  const html = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${name}</title>
<style>
  :root { color-scheme: light dark; --ink: oklch(0.145 0 0); --muted: oklch(0.5 0 0); --line: oklch(0.922 0 0); --paper: oklch(1 0 0); }
  @media (prefers-color-scheme: dark) { :root { --ink: oklch(0.985 0 0); --muted: oklch(0.708 0 0); --line: oklch(1 0 0 / 10%); --paper: oklch(0.145 0 0); } }
  * { box-sizing: border-box; }
  html, body { height: 100%; margin: 0; }
  body { display: grid; place-items: center; padding: 24px; background: var(--paper); color: var(--ink); font: 16px/1.5 Inter, ui-sans-serif, system-ui, sans-serif; -webkit-font-smoothing: antialiased; }
  main { max-width: 22rem; display: grid; gap: 8px; text-align: center; }
  h1 { margin: 0; font-size: 20px; line-height: 28px; font-weight: 600; }
  p { margin: 0; color: var(--muted); font-size: 14px; line-height: 20px; text-wrap: pretty; }
  code { font: 13px/18px ui-monospace, monospace; padding: 2px 6px; border-radius: 6px; box-shadow: inset 0 0 0 1px var(--line); }
</style>
<main>
  <h1>${name}</h1>
  <p>In fake mode no app runs. The real one draws here, from <code>${name}-plugin.&lt;zone&gt;</code>.</p>
  ${kept}
</main>
</html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
};

const keptOf = (now: PagesFakeState, plugin: string): Kept | null => {
  const found = now.kept[plugin];
  return found === undefined
    ? null
    : { url: placeholderOf(plugin, found.version), ...found };
};

const downloaded = (state: Ref, { plugin }: PageAt) =>
  Effect.gen(function* () {
    const now = yield* Stream.runHead(
      Stream.filter(
        SubscriptionRef.changes(state),
        ({ download }) => download !== 'slow',
      ),
    );
    if (now._tag === 'None' || now.value.download === 'fails')
      return yield* new PageRefused({
        why: `Couldn’t download ${plugin}: the phone is offline.`,
      });
    const version = now.value.doors[plugin] ?? FIRST_VERSION;
    const after = yield* SubscriptionRef.updateAndGet(state, (latest) => ({
      ...latest,
      kept: {
        ...latest.kept,
        [plugin]: { version, installedAt: Date.now() },
      },
    }));
    return keptOf(after, plugin)!;
  });

const phoneOf = (state: Ref) => ({
  local: Effect.map(SubscriptionRef.get(state), ({ phone }) => phone),
  page: (plugin: string) => ({ stage: null, plugin, zone: 'kishore.app' }),
  prepare: (at: PageAt) =>
    Effect.flatMap(SubscriptionRef.get(state), (now) => {
      const kept = keptOf(now, at.plugin);
      return kept === null ? downloaded(state, at) : Effect.succeed(kept);
    }),
  update: (at: PageAt) => downloaded(state, at),
  check: ({ plugin }: PageAt) =>
    Effect.map(SubscriptionRef.get(state), (now) => {
      const door = now.doors[plugin] ?? FIRST_VERSION;
      return now.kept[plugin]?.version === door ? null : door;
    }),
  kept: (plugin: string) =>
    SubscriptionRef.changes(state).pipe(
      Stream.map((now) => keptOf(now, plugin)),
      Stream.changesWith(
        (one, other) =>
          one?.version === other?.version &&
          one?.installedAt === other?.installedAt,
      ),
    ),
  relay: () =>
    Stream.fail(new HostRefused({ why: 'In fake mode no door answers.' })),
});

export const pages = Fake.make({
  name: 'pages',
  state: PagesFakeState,
  initial: {
    host: 'answering',
    back: null,
    opened: null,
    phone: false,
    download: 'works',
    doors: {},
    kept: {},
  },
  controls: {
    SetPageHost: Fake.control(
      PagesFakeState,
      Schema.Struct({ host: Host }).annotate({
        description:
          'Makes finding an app’s address slow, so it is still being found until the host answers, or unreachable, as on a host with no app doors beside it.',
      }),
      ({ host }, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, host })),
    ),
    RunOnPhone: Fake.control(
      PagesFakeState,
      Schema.Struct({}).annotate({
        description:
          'The Hub runs in Connect’s phone app, which downloads each app’s page and keeps it before it frames it.',
      }),
      (_, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, phone: true })),
    ),
    SetDownload: Fake.control(
      PagesFakeState,
      Schema.Struct({ download: Download }).annotate({
        description:
          'How the phone downloads an app’s page: works at once, slow until set to works, or fails as with no network.',
      }),
      ({ download }, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, download })),
    ),
    DoorServes: Fake.control(
      PagesFakeState,
      Schema.Struct({ app: Schema.String, version: Schema.String }).annotate({
        description:
          'An app’s door now serves the page of another Version, as when its Computer took a new one.',
      }),
      ({ app, version }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          doors: { ...now.doors, [app]: version },
        })),
    ),
    OpenFrom: Fake.control(
      PagesFakeState,
      Schema.Struct({ url: Schema.String }).annotate({
        description: `Opens the Hub at ${HUB}/?back=url, as an app's door does when it needs a sign-in first.`,
      }),
      ({ url }, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, back: url })),
    ),
  },
  layer: (state) =>
    Layer.succeed(
      Pages,
      Pages.of({
        ...phoneOf(state),
        url: (plugin) =>
          Stream.runHead(
            Stream.filter(
              SubscriptionRef.changes(state),
              ({ host }) => host !== 'slow',
            ),
          ).pipe(
            Effect.map((now) =>
              now._tag === 'Some' && now.value.host === 'answering'
                ? placeholderOf(plugin)
                : null,
            ),
          ),
        back: Effect.map(SubscriptionRef.get(state), ({ back }) =>
          back === null ? null : { to: back, hub: HUB },
        ),
        open: (url) =>
          SubscriptionRef.update(state, (now) => ({ ...now, opened: url })),
      }),
    ),
});
