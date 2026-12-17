import type { Schema } from 'effect';
import { tagsOf } from '../../routing/route/index.ts';
import type { Metadata } from '../../routing/route/index.ts';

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

export interface PageDrawing {
  readonly assets: ClientAssets;
  readonly metadata: Metadata | null;
  readonly views: ReadonlyArray<string>;
  readonly page: DrawnPage | null;
}

export interface DocumentTag {
  readonly tag: 'title' | 'meta' | 'link' | 'script';
  readonly attributes: Readonly<Record<string, string>>;
  readonly text?: string;
}

export const DATA_ID = '__kabuki_data__';

const once = (seen: Set<string>) => (href: string) =>
  !seen.has(href) && !!seen.add(href);

const VIEWPORT = 'width=device-width, initial-scale=1';

export const headTagsOf = (
  { assets, metadata, views }: PageDrawing,
  viewport: string = VIEWPORT,
): ReadonlyArray<DocumentTag> => {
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
  const link = (rel: string) => (href: string) => ({
    tag: 'link' as const,
    attributes: { rel, href },
  });
  return [
    { tag: 'meta', attributes: { charset: 'utf-8' } },
    { tag: 'meta', attributes: { name: 'viewport', content: viewport } },
    ...(metadata?.title === undefined
      ? []
      : [{ tag: 'title' as const, attributes: {}, text: metadata.title }]),
    ...(metadata ? tagsOf(metadata) : []),
    ...styles.map(link('stylesheet')),
    ...preloads.map(link('modulepreload')),
  ];
};

export const scriptTagsOf = ({
  assets,
  page,
}: PageDrawing): ReadonlyArray<DocumentTag> => [
  ...(page
    ? [
        {
          tag: 'script' as const,
          attributes: { type: 'application/json', id: DATA_ID },
          text: JSON.stringify(page).replace(/</g, '\\u003c'),
        },
      ]
    : []),
  {
    tag: 'script',
    attributes: { type: 'module', src: assets.entry.script },
  },
];

const escape = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const VOID = new Set<DocumentTag['tag']>(['meta', 'link']);

export const htmlOf = (tags: ReadonlyArray<DocumentTag>): string =>
  tags
    .map(({ tag, attributes, text = '' }) => {
      const open = `<${tag}${Object.entries(attributes)
        .map(([name, value]) => ` ${name}="${escape(value)}"`)
        .join('')}>`;
      if (VOID.has(tag)) return open;
      return `${open}${tag === 'script' ? text : escape(text)}</${tag}>`;
    })
    .join('');
