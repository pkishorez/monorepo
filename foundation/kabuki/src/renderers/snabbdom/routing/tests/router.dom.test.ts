import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { registry } from '../../../../shared/app/registry.ts';
import { HomeLive, bareRoutes } from '../../../tests/fixture/routes.ts';
import { startAfresh } from '../../../tests/fixture/seen.ts';
import { View, h, html, mount } from '../../view/public.ts';
import type { Mounted } from '../../view/types.ts';
import { Route } from '../../../../shared/routing/public.ts';
import { Router } from '../public.ts';
import type { LinkProps } from '../types.ts';

let host: HTMLElement;
let mounted: Mounted | undefined;

beforeEach(() => {
  registry.clear();
  startAfresh();
  window.scrollTo = (() => {}) as typeof window.scrollTo;
  host = document.createElement('div');
  document.body.append(host);
});
afterEach(() => {
  mounted?.unmount();
  mounted = undefined;
  host.remove();
});

const small = Router.define({
  Home: Route.at('/'),
  Settings: Route.at('/settings'),
});

const openWith = (props: Omit<LinkProps, 'to'>) => {
  history.replaceState(null, '', '/');
  const App = Router.mount(small, {
    routes: {
      Home: {
        view: View.make(HomeLive, () =>
          h('p', [Router.link({ to: small.Settings(), ...props }, 'go')]),
        ),
      },
      Settings: {},
    },
  });
  mounted = mount(host, View.app(App)());
  return host.querySelector('a')!;
};

describe('Router.link', () => {
  it("keeps Snabbdom's own data on its `<a>`, and hears the app's handler first", () => {
    const heard: Array<boolean> = [];
    const link = openWith({
      attrs: { title: 'settings' },
      class: { big: true },
      on: {
        click: (event) => {
          heard.push(event.defaultPrevented);
          event.preventDefault();
        },
      },
    });
    expect(link.title).toBe('settings');
    expect(link.className).toBe('big');
    link.click();
    expect(heard).toEqual([false]);
    expect(location.pathname).toBe('/');
  });
});

describe('outside Router.mount', () => {
  it.each([
    ['Router.outlet', () => Router.outlet()],
    ['Router.link', () => Router.link({ to: bareRoutes.Top() })],
    ['Router.state', () => View.part((self) => String(Router.state(self)))],
  ])('%s says where it must be drawn', (name, draw) => {
    expect(() => html(draw())).toThrow(name);
  });
});

describe('Router.blocker', () => {
  it('asks before the page closes only while `when` is true and its View is drawn', async () => {
    const asks = () => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    const blocking = (when: boolean) =>
      View.part((self) => {
        Router.blocker(self, when);
        return h('p');
      });
    mounted = mount(host, blocking(true));
    await vi.waitFor(() => expect(asks()).toBe(true));
    mounted.redraw(blocking(false));
    expect(asks()).toBe(false);
    mounted.redraw(blocking(true));
    await vi.waitFor(() => expect(asks()).toBe(true));
    mounted.unmount();
    expect(asks()).toBe(false);
  });
});
