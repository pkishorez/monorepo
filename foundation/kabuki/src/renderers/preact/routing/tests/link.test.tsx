/* @jsxImportSource preact */
import { render } from 'preact';
import { Layer } from 'effect';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { memoryAdapter } from '../../../../shared/routing/router/index.ts';
import { HomeLive, fakeData } from '../../../tests/fixture/routes.ts';
import { seen, startAfresh } from '../../../tests/fixture/seen.ts';
import { App as Routed } from '../../tests/routed.tsx';
import { View } from '../../view/public.ts';
import { Adapter, Route } from '../../../../shared/routing/public.ts';
import { Router } from '../public.ts';

let host: HTMLDivElement;

beforeEach(() => {
  startAfresh();
  sessionStorage.clear();
  host = document.createElement('div');
  document.body.append(host);
});

afterEach(() => {
  render(null, host);
  host.remove();
});

const reads = (text: string) =>
  expect.poll(() => host.textContent).toContain(text);

const press = (label: string) =>
  [...host.querySelectorAll('a')]
    .find((each) => each.textContent === label)!
    .click();

it("moves, scrolls, goes Back and is blocked on Preact's own schedule, with no act", async () => {
  const scrolled: Array<number> = [];
  window.scrollTo = ((_: number, y: number) =>
    void scrolled.push(y)) as typeof window.scrollTo;
  Object.defineProperty(window, 'scrollY', { value: 300, configurable: true });
  const adapter = memoryAdapter('/');
  const App = View.app(Routed, {
    name: 'unaided',
    layer: Layer.merge(fakeData().layer, Layer.succeed(Adapter, adapter)),
    input: () => Routed.startAt('/'),
  });
  render(<App />, host);
  await reads('home');
  await expect.poll(() => document.title).toBe('Acme');
  press('settings');
  await reads('settings general');
  expect(scrolled.at(-1)).toBe(0);
  await expect.poll(() => adapter.url()).toBe('/settings');
  adapter.go(-1);
  await reads('home');
  expect(scrolled.at(-1)).toBe(300);
  seen.blocks = true;
  press('settings');
  await expect.poll(() => seen.blocker.state).toBe('blocked');
  expect(host.textContent).toContain('home');
});

it("leaves a click to the browser when the Link has a target, and hears the app's own handlers", async () => {
  const routes = Router.define({
    Home: Route.at('/'),
    Away: Route.at('/away'),
  });
  const heard: Array<string> = [];
  const HomeView = View.make(HomeLive, () => (
    <Router.Link
      to={routes.Away()}
      target="_blank"
      class="away"
      onClick={(event) => {
        heard.push(event.currentTarget.className);
        heard.push(String(event.defaultPrevented));
      }}
      onFocus={() => heard.push('focus')}
    >
      away
    </Router.Link>
  ));
  const Away = Router.mount(routes, {
    routes: { Home: { view: HomeView }, Away: {} },
  });
  const adapter = memoryAdapter('/');
  const App = View.app(Away, {
    name: 'away',
    layer: Layer.merge(fakeData().layer, Layer.succeed(Adapter, adapter)),
    input: () => Away.startAt('/'),
  });
  render(<App />, host);
  const link = host.querySelector('a')!;
  link.focus();
  link.addEventListener('click', (event) => {
    heard.push(String(event.defaultPrevented));
    event.preventDefault();
  });
  link.click();
  expect(heard).toEqual(['focus', 'away', 'false', 'false']);
  expect(adapter.url()).toBe('/');
});
