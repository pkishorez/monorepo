import { Suspense } from 'react';
import type { ComponentType, ReactNode } from 'react';
import { renderToReadableStream } from 'react-dom/server';
import { History, Snapshot } from '../../core/index.ts';
import type { SavedHistory, AnyActor } from '../../core/index.ts';
import { View } from '../../react/index.ts';
import type { LazyView } from '../../react/index.ts';
import { tagsOf } from '../../routing/index.ts';
import type { Served } from '../../routing/index.ts';
import { NOT_HERE, NotHere, PageContext, serialize } from '../app/index.ts';
import type {
  DocumentType,
  DrawnPage,
  Page,
  ServedApp,
  Serving,
} from '../app/index.ts';
import type { Assets, Build } from '../contract/index.ts';

type DrawnApp = ComponentType<{
  readonly saved?: SavedHistory;
  readonly onLazyView?: (view: LazyView<AnyActor>) => void;
}>;

export interface At {
  readonly route: unknown;
  readonly served?: Readonly<Record<string, Served>>;
}

const dataOf = (served: Readonly<Record<string, Served>> = {}) =>
  Object.fromEntries(
    Object.entries(served).flatMap(([name, { outcome }]) =>
      outcome._tag === 'Loaded' ? [[name, outcome.data]] : [],
    ),
  );

const attribute = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

const filesOf = (build: Build, id: string): Assets | undefined =>
  build.views === null
    ? { script: `${build.base}${id}`, styles: [], preloads: [] }
    : build.views[id];

const lazyTags = (build: Build, ids: Iterable<string>): string => {
  const seen = new Set([
    build.entry.script,
    ...build.entry.styles,
    ...build.entry.preloads,
  ]);
  const once = (href: string) => !seen.has(href) && seen.add(href);
  let tags = '';
  for (const id of ids) {
    const files = filesOf(build, id);
    if (!files) continue;
    for (const href of files.styles.filter(once))
      tags += `<link rel="stylesheet" href="${attribute(href)}">`;
    for (const href of files.preloads.filter(once))
      tags += `<link rel="modulepreload" href="${attribute(href)}">`;
    seen.add(files.script);
    tags += `<link rel="modulepreload" href="${attribute(files.script)}" data-kabuki-view="${attribute(id)}">`;
  }
  return tags;
};

const scrollOf = (serving: Serving, route: unknown) => {
  const scroll = serving.restoreScroll(route);
  return scroll ? { scroll } : {};
};

export const drawer = (
  app: ServedApp,
  serving: Serving,
  Document: DocumentType,
  build: Build,
  loading: ReactNode = null,
) => {
  const App = (View.app as (view: unknown) => unknown)(
    app,
  ) as unknown as DrawnApp;

  const html = async (
    drawn: DrawnPage,
    inside: ReactNode,
    views: ReadonlySet<string>,
  ): Promise<string> => {
    const failures: Array<unknown> = [];
    const stream = await renderToReadableStream(
      <PageContext value={drawn}>
        <Document>{inside}</Document>
      </PageContext>,
      {
        onError: (error) => {
          if (error instanceof NotHere) return NOT_HERE;
          failures.push(error);
          return undefined;
        },
      },
    );
    await stream.allReady;
    const text = await new Response(stream).text();
    if (failures.length > 0) throw failures[0];
    const head = text.indexOf('</head>');
    const whole =
      head < 0
        ? text
        : `${text.slice(0, head)}${lazyTags(build, views)}${text.slice(head)}`;
    return whole.startsWith('<!DOCTYPE') ? whole : `<!DOCTYPE html>${whole}`;
  };

  return {
    page: async (at: At): Promise<string> => {
      const started = Snapshot.init(app.actor, { route: at.route });
      const saved = History.save(
        app.actor,
        History.init(serving.fill(started, at.served ?? {})),
      );
      const metadata = serving.routes.metadata(at.route, dataOf(at.served));
      const page: Page = {
        entry: build.entry,
        head: build.head,
        saved,
        drawn: { at: Date.now(), build: build.id },
        ...scrollOf(serving, at.route),
        ...(build.data !== undefined && { data: build.data }),
      };
      const views = new Set<string>();
      return html(
        {
          ...serialize(page),
          metadata: { title: metadata.title, tags: tagsOf(metadata) },
        },
        <App
          saved={saved}
          onLazyView={(view) => {
            if (view.id !== undefined) views.add(view.id);
          }}
        />,
        views,
      );
    },
    shell: (): Promise<string> => {
      const page: Page = {
        entry: build.entry,
        head: build.head,
        drawn: { at: Date.now(), build: build.id },
        ...(build.data !== undefined && { data: build.data }),
      };
      const metadata = serving.routes.rootMetadata;
      return html(
        {
          ...serialize(page),
          metadata: { title: metadata.title, tags: tagsOf(metadata) },
        },
        <Suspense fallback={loading}>
          <NotHere.Draw />
        </Suspense>,
        new Set(),
      );
    },
  };
};
