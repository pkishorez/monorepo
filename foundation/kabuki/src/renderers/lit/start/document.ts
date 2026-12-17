import {
  headTagsOf,
  htmlOf,
  scriptTagsOf,
} from '../../../shared/start/app/index.ts';
import type { PageDrawing } from '../../../shared/start/app/index.ts';

/** The page a Document is written around. */
export interface DocumentPage {
  /** `#root`, with the app drawn in it: in `<body>`, as it is. */
  readonly root: string;
  readonly drawing: PageDrawing;
}

/**
 * The charset, the viewport, the page's title and Metadata tags, its styles,
 * and the chunks its entry and its lazy Views import, as HTML, in the order
 * the browser wants them.
 *
 * `viewport` is that tag's content, as an app that draws under the notch wants
 * it. The tags carry `data-kabuki`: the Router writes them again after each
 * move.
 */
export const head = ({ drawing }: DocumentPage, viewport?: string): string =>
  htmlOf(headTagsOf(drawing, viewport));

/** On a static page, the path and Static Data it was drawn with; then the entry script, which carries on from them, as HTML. */
export const scripts = ({ drawing }: DocumentPage): string =>
  htmlOf(scriptTagsOf(drawing));

/** The plainest Document: Start's parts in an English page. */
export const document = (page: DocumentPage): string =>
  `<!doctype html><html lang="en"><head>${head(page)}</head><body>${page.root}${scripts(page)}</body></html>`;
