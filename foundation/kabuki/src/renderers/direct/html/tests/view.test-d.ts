import { expectTypeOf } from 'vitest';
import { Counter, Row, List } from '../../../tests/fixture/actors.ts';
import { View, Html as Renderer, html } from '../view/public.ts';
import type { Html, ViewOf } from '../view/types.ts';

const title = <S>(h: Html<S>, text: string) => h.h1.children(text);
const counter = View.make(Counter, (h) => {
  // @ts-expect-error A Message belongs to the Actor.
  h.button.on('click', { _tag: 'Missing' });
  // @ts-expect-error A keyboard event needs a known event name.
  h.input.on('keydn', { _tag: 'Bumped' });
  // @ts-expect-error Direct owns the child nodes.
  h.div.prop('innerHTML', '');
  // @ts-expect-error Checked belongs to an input.
  h.div.checked(true);
  return [
    title(h, 'Count'),
    h.input.on('keydown', ({ element, key, value }) => {
      expectTypeOf(element).toEqualTypeOf<HTMLInputElement>();
      expectTypeOf(value).toEqualTypeOf<string>();
      return key === 'Enter' ? { _tag: 'Bumped' } : undefined;
    }),
  ];
});
expectTypeOf(counter).toEqualTypeOf<ViewOf<typeof Counter>>();
const row = View.make(Row, (h) => h.li.children((s) => s.model.text));
View.make(List, (h) => {
  // @ts-expect-error The header has a different Actor.
  h.child((s) => s.children.header, row);
  return h.children((s) => s.children.rows, row);
});

Renderer.make(Counter, (h) => {
  // @ts-expect-error A div has no controlled value.
  h.div.value('test');
  // @ts-expect-error Links need an element with an href.
  h.div.href('/');
  // @ts-expect-error A div cannot be disabled.
  h.div.disabled(true);
  // @ts-expect-error Void elements have no children, even after chaining.
  h.input.value('ok').children('no');
  // @ts-expect-error Void tag names matter even when the DOM type is HTMLElement.
  h.wbr.children('no');
  // @ts-expect-error A role must be known.
  h.div.attr('role', 'badrole');
  // @ts-expect-error ARIA attribute names are checked.
  h.div.attr('aria-hiden', 'true');
  // @ts-expect-error ARIA values are checked.
  h.div.attr('aria-hidden', 'oops');
  // @ts-expect-error Typed ARIA helpers check their values.
  h.div.aria('live', 'maybe');
  // @ts-expect-error Properties belong to the element.
  h.div.prop('missing', 1);
  // @ts-expect-error A checkbox uses a boolean.
  h.input.prop('checked', 'bad');
  // @ts-expect-error Static builders have no Actor data.
  html.div.children((s) => s.model.missing);
  return [
    h.a.href('/'),
    h.colgroup.children(h.col),
    h.div
      .role('status')
      .aria('live', 'polite')
      .attr('aria-hidden', (s) => s.model.count === 0)
      .attr('data-count', (s) => s.model.count),
  ];
});
