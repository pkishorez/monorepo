import { renderToStaticMarkup } from 'react-dom/server';
import { createTheme } from '@kestack/web-platform/ui/foundations';
import type { PageBuild } from './build.ts';

const Theme = createTheme({ defaultTheme: 'dark' });

const VIEWPORT = 'width=device-width, initial-scale=1';

const OWN_EDGES_ONLY_ALONE = `if (window.top === window) document.querySelector('meta[name="viewport"]').content += ', viewport-fit=cover';`;

export const MANIFEST_PATH = '/manifest.webmanifest';

export const ICON_PATH = '/icon.svg';

function Shell({
  build,
  title,
}: {
  readonly build: PageBuild;
  readonly title: string;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content={VIEWPORT} />
        <script dangerouslySetInnerHTML={{ __html: OWN_EDGES_ONLY_ALONE }} />
        <title>{title}</title>
        <Theme.Script />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content={title} />
        <link rel="manifest" href={MANIFEST_PATH} />
        <link rel="icon" href={ICON_PATH} type="image/svg+xml" />
        <link rel="apple-touch-icon" href={ICON_PATH} />
        {build.head.map((script, at) =>
          'src' in script ? (
            <script key={at} type="module" src={script.src} />
          ) : (
            <script
              key={at}
              type="module"
              dangerouslySetInnerHTML={{ __html: script.code }}
            />
          ),
        )}
        {build.styles.map((href) => (
          <link key={href} rel="stylesheet" href={href} />
        ))}
        {build.preloads.map((href) => (
          <link key={href} rel="modulepreload" href={href} />
        ))}
        <script type="module" src={build.script} />
      </head>
      <body>
        <div id="root" />
      </body>
    </html>
  );
}

export const shellHtml = (build: PageBuild, title: string) =>
  `<!doctype html>${renderToStaticMarkup(<Shell build={build} title={title} />)}`;
