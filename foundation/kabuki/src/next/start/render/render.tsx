import type { ReactNode } from 'react';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { Cause, Exit, Layer, ManagedRuntime, Schema } from 'effect';
import type { Effect } from 'effect';
import { Snapshot } from '../../../core/index.ts';
import type { AnyActor } from '../../../core/index.ts';
import { View } from '../../../react/index.ts';
import type { LazyView } from '../../../react/index.ts';
import type {
  Metadata,
  RouteEncoded,
  RouteInfo,
  Routes,
} from '../../routing/types.ts';
import { Document, StartContext, partsOf } from '../app/index.ts';
import type { ClientAssets, Drawing, StartApp } from '../app/index.ts';
import { NotFound, staticsOf } from './static.ts';
import type { AnyStaticRoute } from './static.ts';

/** A page drawn as HTML, or where its URL redirects to. */
export type Rendered =
  | {
      readonly _tag: 'Page';
      readonly status: 200 | 404;
      /** The whole page, `<!doctype html>` first. */
      readonly html: string;
      /** Its path, base included, no query. */
      readonly path: string;
      /** Its Route's dotted name; null for the not-found page. */
      readonly route: string | null;
      /** Its Static Data, by file. */
      readonly data: Readonly<Record<string, Schema.Json>>;
      readonly metadata: Metadata;
    }
  | {
      readonly _tag: 'Redirect';
      readonly status: 308;
      readonly location: string;
    };

/** A page's place, as the build lists it: its path, its Route, and its Static Data files. */
export interface Listed {
  readonly path: string;
  readonly route: string;
  readonly data: ReadonlyArray<string>;
  readonly metadata: Metadata;
}

/** Draws the app's pages as the build and the CDN Worker do. */
export interface Renderer {
  /** The page at a URL, with or without the base. */
  render(url: string): Promise<Rendered>;
  /** The App Shell: the Document with `loading` in `#root`. */
  shell(): Promise<string>;
  /** One Static Data file, by its URL; null when there is none. */
  data(url: string): Promise<Schema.Json | null>;
  /** Every page drawn at the build: none without statics. */
  pages(): Promise<ReadonlyArray<Listed>>;
  readonly routes: Routes<any>;
}

const fail = (message: string, cause?: unknown): never => {
  throw new Error(`[@kestack/kabuki/start] ${message}`, { cause });
};

type Untyped = (
  view: unknown,
  options: object,
) => (props: {
  readonly saved?: unknown;
  readonly onLazyView?: (view: LazyView<AnyActor>) => void;
}) => ReactNode;

const withoutQuery = (path: string) => path.split(/[?#]/)[0]!;

const paramsByLevel = (routes: Routes<any>, route: unknown) => {
  const encoded = Schema.encodeUnknownSync(
    routes.schema as Schema.Codec<unknown, RouteEncoded>,
  )(route);
  const levels = new Map<string, Record<string, string>>();
  let params: Record<string, string> = {};
  let name = '';
  for (let at: RouteEncoded | null = encoded; at; at = at.child) {
    name = name ? `${name}.${at._tag}` : at._tag;
    params = { ...params, ...at.params };
    levels.set(name, params);
  }
  return levels;
};

const pathAt = (info: RouteInfo, params: Readonly<Record<string, string>>) =>
  info.pattern.replace(/([:*])([^/]+)/g, (_, kind: string, name: string) => {
    const value = params[name];
    if (value === undefined)
      return fail(
        `${info.name}'s paths() gave no ${name}: ${JSON.stringify(params)}`,
      );
    return kind === '*'
      ? value.split('/').map(encodeURIComponent).join('/')
      : encodeURIComponent(value);
  });

/** The renderer of an app and its statics, with the client's files to link: what the build and the CDN Worker draw with. */
export const makeRenderer = ({
  app: exported,
  statics: exportedStatics,
  assets,
}: {
  readonly app: StartApp;
  readonly statics?: unknown;
  readonly assets: ClientAssets;
}): Renderer => {
  const parts = partsOf(exported);
  const { routed } = parts;
  const routes = routed.routes as Routes<any>;
  const statics = staticsOf(exportedStatics);
  if (statics && statics.routes.base !== routes.base)
    fail(
      `static.server.ts names Routes under base '${statics.routes.base}', and the app's are under '${routes.base}'`,
    );
  const entries = statics?.entries ?? {};
  let services: ManagedRuntime.ManagedRuntime<never, unknown> | undefined;
  const run = async <A,>(effect: Effect.Effect<A, unknown, any>) =>
    (services ??= ManagedRuntime.make(
      (statics?.layer ?? Layer.empty) as Layer.Layer<never, unknown>,
    )).runPromiseExit(effect as Effect.Effect<A, unknown, never>);

  const loadLevel = async (
    name: string,
    params: Readonly<Record<string, string>>,
    path: string,
  ): Promise<Schema.Json | null> => {
    const load = entries[name]?.data;
    if (!load)
      return fail(
        `${name} has Static Data and static.server.ts gives none: add '${name}': { data } to Start.static`,
      );
    const exit = await run(load(params));
    if (Exit.isFailure(exit)) {
      const error = Cause.squash(exit.cause);
      if (error instanceof NotFound) return null;
      return fail(`${name}'s Static Data failed at ${path}`, error);
    }
    const info = routes.list.find((each) => each.name === name);
    if (info?.data) {
      const checked = Schema.decodeUnknownExit(
        info.data as Schema.Codec<unknown, unknown>,
      )(exit.value);
      if (Exit.isFailure(checked))
        fail(
          `${name}'s Static Data at ${path} does not match its Schema: ${Cause.pretty(checked.cause)}`,
        );
    }
    return exit.value as Schema.Json;
  };

  const App = (View.app as unknown as Untyped)(routed, {
    name: parts.name ?? 'kabuki-start',
  });
  const DrawnDocument = parts.document ?? Document;

  const page = (drawing: Drawing, inside: string) =>
    `<!doctype html>${renderToStaticMarkup(
      <StartContext value={drawing}>
        <DrawnDocument>
          <div id="root" dangerouslySetInnerHTML={{ __html: inside }} />
        </DrawnDocument>
      </StartContext>,
    )}`;

  const draw = async (
    url: string,
    path: string,
    route: unknown,
    data: Readonly<Record<string, Schema.Json>>,
    status: 200 | 404,
  ): Promise<Rendered> => {
    await routed.preload(url, { data: false });
    const snapshot = (
      Snapshot.init as (actor: AnyActor, input: unknown) => Snapshot<AnyActor>
    )(routed.actor, routed.startAt(url, data));
    const views = new Set<string>();
    const inside = renderToString(
      parts.around(
        <App
          saved={Snapshot.save(routed.actor, snapshot)}
          onLazyView={(view) => {
            if (view.id !== undefined) views.add(view.id);
          }}
        />,
      ),
    );
    const metadata = routes.metadata(route as never, (file) => data[file]);
    return {
      _tag: 'Page',
      status,
      html: page(
        { assets, metadata, views: [...views], page: { path, data } },
        inside,
      ),
      path,
      route: route === null ? null : nameOf(route),
      data,
      metadata,
    };
  };

  const nameOf = (route: unknown) =>
    [...paramsByLevel(routes, route).keys()].at(-1)!;

  const render = async (url: string): Promise<Rendered> => {
    const read = routes.read(url);
    if (read._tag === 'Redirect')
      return {
        _tag: 'Redirect',
        status: 308,
        location: routes.path(read.to),
      };
    if (read._tag === 'NotFound')
      return draw(url, `${routes.base}${read.path}`, null, {}, 404);
    const levels = paramsByLevel(routes, read.route);
    const path = withoutQuery(read.path);
    const files = routes.dataOf(read.route);
    const loaded = await Promise.all(
      files.map(({ name }) => loadLevel(name, levels.get(name) ?? {}, path)),
    );
    const data: Record<string, Schema.Json> = {};
    files.forEach(({ url: file }, at) => {
      if (loaded[at] !== null) data[file] = loaded[at]!;
    });
    const missing = loaded.some((value) => value === null);
    return draw(read.path, path, read.route, data, missing ? 404 : 200);
  };

  const levelPath = (url: string) => {
    const file = withoutQuery(new URL(url, 'http://kabuki.local').pathname);
    const prefix = `${routes.base}/_data`;
    if (!file.startsWith(`${prefix}/`) || !file.endsWith('.json')) return null;
    const level = file.slice(prefix.length, -'.json'.length);
    return { file, level: level === '/index' ? '/' : level };
  };

  const data = async (url: string): Promise<Schema.Json | null> => {
    const at = levelPath(url);
    if (!at) return null;
    const read = routes.read(`${routes.base}${at.level}`);
    if (read._tag !== 'Found') return null;
    const file = routes.dataOf(read.route).find((each) => each.url === at.file);
    if (!file) return null;
    const params = paramsByLevel(routes, read.route).get(file.name) ?? {};
    return loadLevel(file.name, params, at.level);
  };

  const pages = async (): Promise<ReadonlyArray<Listed>> => {
    if (!statics) return [];
    const skipped = new Set<string>();
    const listed: Array<Listed> = [];
    for (const info of routes.list) {
      const entry: AnyStaticRoute | undefined = entries[info.name];
      if (
        entry?.prerender === false ||
        (info.parent !== null && skipped.has(info.parent))
      ) {
        skipped.add(info.name);
        continue;
      }
      let all: ReadonlyArray<Readonly<Record<string, string>>> = [{}];
      if (info.params.length > 0) {
        if (!entry?.paths)
          fail(
            `${info.name} has params and is drawn at the build, so Start.static needs its paths: '${info.name}': { paths }, or prerender: false`,
          );
        const exit = await run(entry!.paths!());
        if (Exit.isFailure(exit))
          fail(`${info.name}'s paths failed`, Cause.squash(exit.cause));
        all = (exit as Exit.Success<typeof all>).value;
      }
      for (const params of all) {
        const read = routes.read(`${routes.base}${pathAt(info, params)}`);
        if (read._tag !== 'Found')
          fail(
            `${info.name}'s path ${pathAt(info, params)} is not one of its own`,
          );
        const found = read as Extract<typeof read, { _tag: 'Found' }>;
        listed.push({
          path: withoutQuery(found.path),
          route: info.name,
          data: routes.dataOf(found.route).map((file) => file.url),
          metadata: routes.metadata(found.route, () => undefined),
        });
      }
    }
    return listed;
  };

  const { canonical: _everyPage, ...shellMetadata } = routes.rootMetadata;
  const shell = async () =>
    page(
      { assets, metadata: shellMetadata, views: [], page: null },
      renderToStaticMarkup(<>{parts.loading}</>),
    );

  return { render, shell, data, pages, routes };
};
