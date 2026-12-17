import { collectResultSync } from '@lit-labs/ssr/lib/render-result.js';
import { render } from '@lit-labs/ssr/lib/render.js';
import { nothing } from 'lit-html';
import { cdnWith, rendererWith } from '../../../shared/start/render/index.ts';
import { appOf } from '../view/index.ts';
import { drawAround } from './app.ts';
import type { StartParts } from './app.ts';
import { document } from './document.ts';

export const toHtml = (drawn: unknown): string =>
  collectResultSync(render(drawn));

/** The renderer of an app and its statics, with the client's files to link: what the build and the CDN Worker draw with. */
export const makeRenderer = rendererWith<StartParts>({
  app: (parts) => {
    const App = appOf(parts.routed, { name: parts.name ?? 'kabuki-start' });
    return (saved) => {
      const views = new Set<string>();
      const onLazyView = ({ id }: { readonly id: string | undefined }) => {
        if (id !== undefined) views.add(id);
      };
      const html = toHtml(drawAround(parts, App({ saved, onLazyView })));
      return { html, views: [...views] };
    };
  },
  loading: ({ loading = nothing }) => toHtml(loading),
  document: ({ document: write = document }, drawing, inside) =>
    write({ root: `<div id="root">${inside}</div>`, drawing }),
});

/** The CDN Worker of an app: what `virtual:kabuki/start/cdn` makes from the app, its statics and `cloudflare(…)`. */
export const serveCdn = cdnWith(makeRenderer);
