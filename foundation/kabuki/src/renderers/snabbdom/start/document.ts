import type { VNode } from 'snabbdom';
import { h } from 'snabbdom/build/h.js';
import { headTagsOf, scriptTagsOf } from '../../../shared/start/app/index.ts';
import type { DocumentTag } from '../../../shared/start/app/index.ts';
import type { DocumentProps } from './app.ts';

const drawn = (tags: ReadonlyArray<DocumentTag>): Array<VNode> =>
  tags.map(({ tag, attributes, text }) =>
    tag === 'script' && text !== undefined
      ? h(tag, { attrs: { ...attributes }, props: { innerHTML: text } })
      : h(tag, { attrs: { ...attributes } }, text ?? []),
  );

/**
 * The charset, the viewport, the page's title and Metadata tags, its styles,
 * and the chunks its entry and its lazy Views import, in the order the browser
 * wants them.
 *
 * The tags carry `data-kabuki`: the Router writes them again after each move.
 * `viewport` is that tag's content, as an app that draws under the notch wants
 * it.
 */
export const head = (
  { drawing }: Pick<DocumentProps, 'drawing'>,
  viewport?: string,
): Array<VNode> => drawn(headTagsOf(drawing, viewport));

/** On a static page, the path and Static Data it was drawn with; then the entry script, which carries on from them. */
export const scripts = ({
  drawing,
}: Pick<DocumentProps, 'drawing'>): Array<VNode> =>
  drawn(scriptTagsOf(drawing));

/** The plainest Document: Start's parts in an English page. */
export const document = (page: DocumentProps): VNode =>
  h('html', { attrs: { lang: 'en' } }, [
    h('head', head(page)),
    h('body', [page.children, ...scripts(page)]),
  ]);
