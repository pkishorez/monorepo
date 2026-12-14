import { Schema } from 'effect';
import { afterEach, describe, expect, expectTypeOf, it } from 'vitest';
import { Actor, Runtime } from '../../../core/index.ts';
import type { Runtime as RuntimeOf } from '../../../core/index.ts';
import { View } from '../../../react/index.ts';
import { Route, Router } from '../public.ts';
import { landing } from '../router/index.ts';

const signed =
  'client_id=a&scope=openid&scope=email&exp=1&sig=x%2By&ba_param=scope';

const routes = Router.define({
  Home: Route.at('/'),
  Login: Route.at('/login', {
    search: 'whole',
    query: { return_to: Schema.optionalKey(Schema.String) },
  }),
});

describe("a Route with search: 'whole'", () => {
  it('keeps every key of the query, repeated or not, as written', () => {
    const read = routes.read(`/login?${signed}&return_to=%2F`);
    expect(read).toEqual({
      _tag: 'Found',
      route: {
        _tag: 'Login',
        params: {},
        query: { return_to: '/' },
        search: `${signed}&return_to=%2F`,
        child: null,
      },
      path: `/login?${signed}&return_to=%2F`,
    });
    expect(routes.read('/login')).toMatchObject({
      _tag: 'Found',
      route: { search: '' },
      path: '/login',
    });
  });

  it('lands at the URL as written, never a canonical one', () => {
    expect(landing(routes, `/login?${signed}#top`).url).toBe(
      `/login?${signed}#top`,
    );
    expect(landing(routes, '/?client_id=a').url).toBe('/');
  });

  it('writes its URL from search, or from its query fields when none is given', () => {
    expect(routes.path(routes.Login({ search: signed }))).toBe(
      `/login?${signed}`,
    );
    const back = routes.Login({ return_to: '/a b' });
    expect(back).toMatchObject({ search: 'return_to=%2Fa+b' });
    expect(routes.read(routes.path(back))).toMatchObject({
      _tag: 'Found',
      route: back,
    });
    type Routed = ReturnType<typeof routes.Home>;
    expectTypeOf<
      Extract<Routed, { _tag: 'Login' }>['search']
    >().toEqualTypeOf<string>();
    expectTypeOf<Extract<Routed, { _tag: 'Home' }>>().not.toHaveProperty(
      'search',
    );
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
  },
});

const made: Array<RuntimeOf<any>> = [];
afterEach(async () => {
  for (const runtime of made.splice(0)) await runtime.dispose();
});

describe("Router.mount at a Route with search: 'whole'", () => {
  it("hands the Route's Actor the whole query in its match", () => {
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
