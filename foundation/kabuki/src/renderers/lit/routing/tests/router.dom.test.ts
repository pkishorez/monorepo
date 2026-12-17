import { Layer, Schema } from 'effect';
import { html, nothing, render } from 'lit-html';
import { map } from 'lit-html/directives/map.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Actor } from '../../../../core/index.ts';
import { Adapter, Route } from '../../../../shared/routing/public.ts';
import { memoryAdapter } from '../../../../shared/routing/router/index.ts';
import { flush } from '../../tests/page.ts';
import { appOf } from '../../view/index.ts';
import { View } from '../../view/public.ts';
import type { Self } from '../../view/types.ts';
import { Router } from '../public.ts';

const routes = Router.define({
  Home: Route.at('/'),
  Fragile: Route.at('/fragile'),
  Late: Route.at('/late'),
});

const FragileLive = Actor.define('Fragile', {
  model: { items: Schema.Array(Schema.Number) },
  message: { Added: { item: Schema.Number } },
}).build({
  init: () => ({ model: { items: [1] } }),
  on: {
    Added: ({ item }, { model }) => ({
      model: { items: [...model.items, item] },
    }),
  },
});

const HomeLive = Actor.define('Home', {}).build({});

const link = (self: Self, to: ReturnType<typeof routes.Home>, label: string) =>
  html`<a href=${Router.link(self, { to })}>${label}</a>`;

let send: (item: number) => void;
let stays = false;

const FragileView = View.make(FragileLive, (self) => {
  send = (item) => self.send({ _tag: 'Added', item });
  return html`${Router.blocker(self, true, () => nothing)}
    <p>
      ${map(self.model.items, (item) => {
        if (item < 0) throw new Error(`no ${item}`);
        return item;
      })}
    </p>`;
});

const App = Router.mount(routes, {
  error: ({ self, error, retry }) =>
    html`<button @click=${retry}>${(error as Error).message}</button>
      ${link(self, routes.Home(), 'go home')}`,
  routes: {
    Home: {
      view: View.make(
        HomeLive,
        (self) =>
          html`<a
            @click=${(event: Event) => stays && event.preventDefault()}
            href=${Router.link(self, { to: routes.Fragile() })}
            >fragile</a
          >`,
      ),
    },
    Fragile: { view: FragileView },
    Late: {
      view: View.lazy(HomeLive, () => Promise.reject(new Error('offline'))),
      pending: 'coming',
    },
  },
});

let host: HTMLElement;
let made = 0;
beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  stays = false;
  window.scrollTo = (() => {}) as typeof window.scrollTo;
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(async () => {
  render(nothing, host);
  await flush();
  host.remove();
  vi.restoreAllMocks();
});

const open = async (url: string) => {
  const opened = appOf(App, {
    name: `lit-routed-${made++}`,
    layer: Layer.succeed(Adapter, memoryAdapter(url)) as never,
    input: () => App.startAt(url),
  });
  render(opened(), host);
  await flush();
};
const text = () => host.textContent!.replace(/\s+/g, ' ').trim();
const click = (selector: string) =>
  flush(() => host.querySelector<HTMLElement>(selector)!.click());

describe('a View that throws as it is drawn again, deep in its template', () => {
  it('is its error View, whose Links work, and nothing of it is left behind', async () => {
    await open('/fragile');
    expect(text()).toBe('1');
    await flush(() => send(-1));
    expect(text()).toBe('no -1 go home');
    await click('button');
    expect(text()).toBe('no -1 go home');
    await click('a');
    expect(text()).toBe('fragile');
  });
});

describe('a lazy Route', () => {
  it('is its pending element, then its error View when its code does not load', async () => {
    await open('/late');
    expect(text()).toBe('offline go home');
  });
});

describe('a Link', () => {
  it('moves nothing when an @click before its href says no', async () => {
    await open('/');
    stays = true;
    await click('a');
    expect(text()).toBe('fragile');
    stays = false;
    await click('a');
    expect(text()).toBe('1');
  });

  it('says so when it is not the href of an element', () => {
    const wrong = View.make(
      HomeLive,
      (self) => html`<a title=${Router.link(self, { to: routes.Home() })}></a>`,
    );
    expect(() => render(appOf(wrong)(), host)).toThrow('is the href of an <a>');
  });
});

describe('outside Router.mount', () => {
  it('an Outlet says so', () => {
    const lost = View.make(HomeLive, (self) => html`${Router.outlet(self)}`);
    expect(() => render(appOf(lost)(), host)).toThrow(
      'Router.outlet is drawn outside an app',
    );
  });
});
