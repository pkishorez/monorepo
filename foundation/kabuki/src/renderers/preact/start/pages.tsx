/* @jsxImportSource preact */
import { renderToString } from 'preact-render-to-string';
import { cdnWith, rendererWith } from '../../../shared/start/render/index.ts';
import { appOf } from '../view/index.ts';
import { aroundOf } from './app.tsx';
import type { StartParts } from './app.tsx';
import { Document, StartContext } from './document.tsx';

/** The renderer of an app and its statics, with the client's files to link: what the build and the CDN Worker draw with. */
export const makeRenderer = rendererWith<StartParts>({
  app: (parts) => {
    const App = appOf(parts.routed, {
      name: parts.name ?? 'kabuki-start',
    });
    const around = aroundOf(parts);
    return (saved) => {
      const views = new Set<string>();
      const html = renderToString(
        <>
          {around(
            <App
              saved={saved}
              onLazyView={({ id }) => {
                if (id !== undefined) views.add(id);
              }}
            />,
          )}
        </>,
      );
      return { html, views: [...views] };
    };
  },
  loading: ({ loading }) => renderToString(<>{loading}</>),
  document: ({ document: Drawn = Document }, drawing, inside) =>
    `<!doctype html>${renderToString(
      <StartContext value={drawing}>
        <Drawn>
          <div id="root" dangerouslySetInnerHTML={{ __html: inside }} />
        </Drawn>
      </StartContext>,
    )}`,
});

/** The CDN Worker of an app: what `virtual:kabuki/start/cdn` makes from the app, its statics and `cloudflare(…)`. */
export const serveCdn = cdnWith(makeRenderer);
