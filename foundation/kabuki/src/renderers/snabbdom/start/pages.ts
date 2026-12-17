import { h } from 'snabbdom/build/h.js';
import { cdnWith, rendererWith } from '../../../shared/start/render/index.ts';
import { appOf, html } from '../view/index.ts';
import { aroundOf } from './app.ts';
import type { StartParts } from './app.ts';
import { document as plain } from './document.ts';

/** The renderer of an app and its statics, with the client's files to link: what the build and the CDN Worker draw with. */
export const makeRenderer = rendererWith<StartParts>({
  app: (parts) => {
    const App = appOf(parts.routed as never, {
      name: parts.name ?? 'kabuki-start',
    });
    const around = aroundOf(parts);
    return (saved) => {
      const views = new Set<string>();
      const drawn = html(
        around(
          App({
            saved,
            onLazyView: ({ id }) => {
              if (id !== undefined) views.add(id);
            },
          }),
        ),
      );
      return { html: drawn, views: [...views] };
    };
  },
  loading: ({ loading }) => (loading ? html(loading) : ''),
  document: ({ document = plain }, drawing, inside) =>
    `<!doctype html>${html(
      document({
        drawing,
        children: h('div', {
          attrs: { id: 'root' },
          props: { innerHTML: inside },
        }),
      }),
    )}`,
});

/** The CDN Worker of an app: what `virtual:kabuki/start/cdn` makes from the app, its statics and `cloudflare(…)`. */
export const serveCdn = cdnWith(makeRenderer);
