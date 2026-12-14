import { createContext, use } from 'react';
import type { Schema } from 'effect';
import { tagsOf } from '../../routing/route/index.ts';
import type { Metadata } from '../../routing/types.ts';
import type { DocumentProps } from './app.tsx';

/** One script and what it needs first: its styles and the chunks it imports. */
export interface Assets {
  readonly script: string;
  readonly styles: ReadonlyArray<string>;
  readonly preloads: ReadonlyArray<string>;
}

/** What the client build made, as the Document links it: the entry, and each lazy View by its id. */
export interface ClientAssets {
  /** Vite's `base`: `/`, or `/app/`. */
  readonly base: string;
  readonly entry: Assets;
  readonly views: Readonly<Record<string, Assets>>;
}

/** A page as the browser carries on from it: its path and the Static Data it was drawn with, by file. */
export interface DrawnPage {
  readonly path: string;
  readonly data: Readonly<Record<string, Schema.Json>>;
}

export interface Drawing {
  readonly assets: ClientAssets;
  readonly metadata: Metadata | null;
  readonly views: ReadonlyArray<string>;
  readonly page: DrawnPage | null;
}

export const StartContext = createContext<Drawing | null>(null);

export const DATA_ID = '__kabuki_data__';

const drawing = (part: string): Drawing => {
  const drawn = use(StartContext);
  if (!drawn)
    throw new Error(
      `[@kestack/kabuki/start] ${part} is drawn only inside the Document Start draws`,
    );
  return drawn;
};

const once = (seen: Set<string>) => (href: string) =>
  !seen.has(href) && !!seen.add(href);

/**
 * The charset, the viewport, the page's title and Metadata tags, its styles,
 * and the chunks its entry and its lazy Views import, in the order the browser
 * wants them.
 *
 * The tags carry `data-kabuki`: the Router writes them again after each move.
 */
function Head({
  viewport = 'width=device-width, initial-scale=1',
}: {
  /** The viewport tag's content, as an app that draws under the notch wants it. */
  readonly viewport?: string;
}) {
  const { assets, metadata, views } = drawing('<Start.Head />');
  const lazy = views.flatMap((id) => {
    const found = assets.views[id];
    return found ? [found] : [];
  });
  const styles = [assets.entry.styles, ...lazy.map((each) => each.styles)]
    .flat()
    .filter(once(new Set()));
  const preloads = [
    ...assets.entry.preloads,
    ...lazy.flatMap((each) => [...each.preloads, each.script]),
  ].filter(once(new Set([assets.entry.script])));
  return (
    <>
      <meta charSet="utf-8" />
      <meta name="viewport" content={viewport} />
      {metadata?.title !== undefined && <title>{metadata.title}</title>}
      {metadata &&
        tagsOf(metadata).map(({ tag: Tag, attributes }, at) => (
          <Tag key={at} {...attributes} />
        ))}
      {styles.map((href) => (
        <link key={href} rel="stylesheet" href={href} />
      ))}
      {preloads.map((href) => (
        <link key={href} rel="modulepreload" href={href} />
      ))}
    </>
  );
}

const json = (page: DrawnPage) => JSON.stringify(page).replace(/</g, '\\u003c');

/** On a static page, the path and Static Data it was drawn with; then the entry script, which carries on from them. */
function Scripts() {
  const { assets, page } = drawing('<Start.Scripts />');
  return (
    <>
      {page && (
        <script
          type="application/json"
          id={DATA_ID}
          dangerouslySetInnerHTML={{ __html: json(page) }}
        />
      )}
      <script type="module" src={assets.entry.script} />
    </>
  );
}

/** The plainest Document: Start's parts in an English page. */
function Document({ children }: DocumentProps) {
  return (
    <html lang="en">
      <head>
        <Head />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

export { Document, Head, Scripts };
