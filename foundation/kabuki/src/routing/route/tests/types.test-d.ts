import { Schema } from 'effect';
import { describe, expectTypeOf, it } from 'vitest';
import { Route, Router } from '../../public.ts';
import type { ParamNames, RouteOf } from '../../types.ts';
import { routes } from './fixture.ts';

type Routes = typeof routes;
type Tree = Routes extends { readonly list: unknown }
  ? Parameters<Routes['path']>[0]
  : never;

describe('types', () => {
  it('reads param names from a path', () => {
    expectTypeOf<ParamNames<'/projects/:id/tasks/:task'>>().toEqualTypeOf<
      'id' | 'task'
    >();
    expectTypeOf<ParamNames<'/docs/*rest'>>().toEqualTypeOf<'rest'>();
    expectTypeOf<ParamNames<'/'>>().toEqualTypeOf<never>();
  });

  it('types a maker by every param down to it and every query field on the way', () => {
    expectTypeOf(routes.Projects.Task)
      .parameter(0)
      .toEqualTypeOf<{ readonly id: number; readonly task: string }>();
    expectTypeOf(routes.Projects.Files)
      .parameter(0)
      .toEqualTypeOf<{ readonly id: number; readonly sort?: string }>();
    expectTypeOf(routes.Home).parameter(0).toEqualTypeOf<{} | undefined>();
    routes.Settings();
    routes.Settings({ tab: 'a' });
    // @ts-expect-error a param is required
    routes.Projects();
    // @ts-expect-error id is a number
    routes.Projects({ id: '4' });
  });

  it('types the Route value level by level', () => {
    expectTypeOf(routes.Home()).toEqualTypeOf<Tree>();
    type Projects = Extract<Tree, { _tag: 'Projects' }>;
    expectTypeOf<Projects['params']>().toEqualTypeOf<{ readonly id: number }>();
    type Child = NonNullable<Projects['child']>;
    expectTypeOf<Child['_tag']>().toEqualTypeOf<'Task' | 'Files'>();
    expectTypeOf<
      Extract<Child, { _tag: 'Task' }>['child']
    >().toEqualTypeOf<null>();
    expectTypeOf<Extract<Tree, { _tag: 'Settings' }>['query']>().toEqualTypeOf<{
      readonly tab?: string;
      readonly page?: number;
    }>();
    expectTypeOf<RouteOf<{}>>().toEqualTypeOf<never>();
  });

  it('types a Metadata function by its params and Static Data', () => {
    Route.at('/:slug', {
      data: Schema.Struct({ title: Schema.String }),
      metadata: ({ params, data }) => {
        expectTypeOf(params).toEqualTypeOf<{ readonly slug: string }>();
        expectTypeOf(data).toEqualTypeOf<
          { readonly title: string } | undefined
        >();
        return {};
      },
    });
  });

  it('refuses a param the path lacks, or a query field named like a param', () => {
    // @ts-expect-error the path has no :other
    Route.at('/:id', { params: { other: Schema.String } });
    // @ts-expect-error id is a param
    Route.at('/:id', { query: { id: Schema.optionalKey(Schema.String) } });
  });

  it('refuses a name written twice on one way from the root', () => {
    // @ts-expect-error id is a param of A and of A.B
    Router.define({
      A: Route.at('/a/:id', { children: { B: Route.at('/b/:id') } }),
    });
    // @ts-expect-error tab is a query field of A and a param of A.B
    Router.define({
      A: Route.at('/a', {
        query: { tab: Schema.optionalKey(Schema.String) },
        children: { B: Route.at('/:tab') },
      }),
    });
    Router.define({
      A: Route.at('/a/:id', { children: { B: Route.at('/b') } }),
      B: Route.at('/b/:id'),
    });
  });

  it('types a redirect by its pattern and the Routes', () => {
    Router.define(
      { Home: Route.at('/'), Post: Route.at('/p/:slug') },
      {
        redirect: {
          '/x/:slug': (r, params) => {
            expectTypeOf(params).toEqualTypeOf<{ readonly slug: string }>();
            return r.Post(params);
          },
        },
      },
    );
  });
});
