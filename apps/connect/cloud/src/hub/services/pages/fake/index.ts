import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Pages } from '../contract/index.ts';

const HUB = 'https://connect.kishore.app';

const Host = Schema.Literals(['answering', 'slow', 'unreachable']);

const PagesFakeState = Schema.Struct({
  host: Host,
  back: Schema.NullOr(Schema.String),
  opened: Schema.NullOr(Schema.String),
});

const escaped = (text: string) =>
  text.replace(/[&<>"]/g, (found) => `&#${found.charCodeAt(0)};`);

const placeholderOf = (plugin: string) => {
  const name = escaped(plugin);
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
</main>
</html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
};

export const pages = Fake.make({
  name: 'pages',
  state: PagesFakeState,
  initial: { host: 'answering', back: null, opened: null },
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
