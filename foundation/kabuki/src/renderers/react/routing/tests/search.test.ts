import { Schema } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import { Actor, Runtime } from '../../../../core/index.ts';
import type { Runtime as RuntimeOf } from '../../../../core/index.ts';
import { View } from '../../view/index.ts';
import { Router } from '../public.ts';
import { Route } from '../../../../shared/routing/public.ts';
import { landing } from '../../../../shared/routing/router/index.ts';

const signed =
  'client_id=a&scope=openid&scope=email&exp=1&sig=x%2By&ba_param=scope';

const routes = Router.define({
  Home: Route.at('/'),
  Login: Route.at('/login', {
    query: {
      return_to: Schema.optionalKey(Schema.String),
      client_id: Schema.optionalKey(Schema.String),
    },
  }),
  Settings: Route.at('/settings', {
    query: { tab: Schema.optionalKey(Schema.String) },
  }),
});

describe('a query with fields no Route declares', () => {
  it('keeps every key of the query, repeated or not, as written', () => {
    const read = routes.read(`/login?${signed}&return_to=%2F`);
    expect(read).toEqual({
      _tag: 'Found',
      route: {
        _tag: 'Login',
        params: {},
        query: { return_to: '/', client_id: 'a' },
        search: `${signed}&return_to=%2F`,
        child: null,
      },
      path: `/login?${signed}&return_to=%2F`,
    });
    expect(routes.read('/login')).toEqual({
      _tag: 'Found',
      route: routes.Login(),
      path: '/login',
    });
    expect(routes.read('/settings?tab=a')).toEqual({
      _tag: 'Found',
      route: routes.Settings({ tab: 'a' }),
      path: '/settings?tab=a',
    });
  });

  it('puts only the declared fields right, and leaves the rest in place', () => {
    const read = routes.read('/settings/?utm_source=x&tab=a&tab=b&seed=1');
    expect(read).toEqual({
      _tag: 'Redirect',
      to: {
        ...routes.Settings({ tab: 'a' }),
        search: 'utm_source=x&tab=a&seed=1',
      },
    });
    expect(
      routes.path(read._tag === 'Redirect' ? read.to : routes.Home(), {
        hash: 'top',
      }),
    ).toBe('/settings?utm_source=x&tab=a&seed=1#top');
  });

  it('lands at the URL as written, and keeps the rest through a redirect', () => {
    expect(landing(routes, `/login?${signed}#top`).url).toBe(
      `/login?${signed}#top`,
    );
    expect(landing(routes, '/?client_id=a').url).toBe('/?client_id=a');
    expect(landing(routes, '/settings/?debug').url).toBe('/settings?debug');
  });

  it('writes a Route made by its maker from its declared fields alone', () => {
    const back = routes.Login({ return_to: '/a b' });
    expect(routes.path(back)).toBe('/login?return_to=%2Fa+b');
    expect(routes.read(routes.path(back))).toMatchObject({
      _tag: 'Found',
      route: back,
    });
  });
});

const LoginPage = Actor.define('LoginPage', {
  props: { search: Schema.String, returnTo: Schema.NullOr(Schema.String) },
}).build({});

const App = Router.mount(routes, {
  routes: {
    Home: {
      view: View.make(Actor.define('HomePage', {}).build({}), () => null),
    },
    Login: {
      view: View.make(LoginPage, () => null),
      props: ({ search, query }) => ({
        search,
        returnTo: query.return_to ?? null,
      }),
    },
    Settings: {
      view: View.make(Actor.define('SettingsPage', {}).build({}), () => null),
    },
  },
});

const made: Array<RuntimeOf<any>> = [];
afterEach(async () => {
  for (const runtime of made.splice(0)) await runtime.dispose();
});

describe('Router.mount', () => {
  it("hands every Route's Actor the whole query in its match", () => {
    const runtime = Runtime.make(App.actor, {
      input: App.startAt(`/login?${signed}&return_to=%2F`),
    });
    made.push(runtime);
    const login = (
      runtime.root.children as { app: { children: Record<string, unknown> } }
    ).app.children['Login'] as { props: unknown };
    expect(login.props).toMatchObject({
      search: `${signed}&return_to=%2F`,
      returnTo: '/',
    });
  });
});
