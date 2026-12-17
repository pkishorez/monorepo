import { describe, expect, it } from 'vitest';
import { attributesModule } from 'snabbdom/build/modules/attributes.js';
import { View, h, html } from '../public.ts';
import { Cell } from './board.ts';

describe('html', () => {
  it('needs no window', () => {
    expect(typeof window).toBe('undefined');
    expect(attributesModule).toBeDefined();
    const App = View.app(
      View.make(Cell, ({ model }) =>
        h('p', { style: { color: 'red' } }, model.look),
      ),
      { input: () => ({ name: 'a' }) },
    );
    expect(html(App())).toBe('<p style="color: red">p</p>');
  });

  it('escapes text, attributes and comments', () => {
    expect(
      html(
        h('p', { attrs: { title: `"<'&>` } }, [`<b> & "q"`, h('!', '--><b>')]),
      ),
    ).toBe(
      `<p title="&quot;&lt;'&amp;&gt;">&lt;b&gt; &amp; &quot;q&quot;<!--- -><b>--></p>`,
    );
  });

  it('refuses a name that would break out of its tag', () => {
    expect(() => html(h('p', { attrs: { 'a b': '1' } }))).toThrow('"a b"');
    expect(() => html(h('p', { attrs: { 'x><script': '1' } }))).toThrow(
      'no name for an attribute',
    );
    expect(() => html(h('p><script'))).toThrow('no name for an element');
  });

  it('closes no void element, and writes a true attribute bare and a false one not at all', () => {
    expect(
      html(
        h('div', [
          h('br'),
          h('input', {
            attrs: { disabled: true, hidden: false, type: 'checkbox' },
            props: { checked: true, required: false, tabIndex: 2 },
          }),
          h('img', { attrs: { alt: '' } }),
        ]),
      ),
    ).toBe(
      '<div><br><input disabled="" type="checkbox" checked="" tabindex="2"><img alt=""></div>',
    );
  });

  it('writes the id, classes, data and styles a patch would', () => {
    expect(
      html(
        h('p#id.a.b', {
          class: { b: false, c: true },
          dataset: { longName: 'x' },
          attrs: { style: 'top: 0' },
          props: { htmlFor: 'f' },
          style: {
            backgroundColor: 'red',
            '--gap': '1px',
            webkitTransition: 'none',
            delayed: { color: 'blue' },
            remove: { opacity: '0' },
          },
        } as never),
      ),
    ).toBe(
      '<p id="id" class="a c" style="top: 0; background-color: red; --gap: 1px; -webkit-transition: none" for="f" data-long-name="x"></p>',
    );
  });

  it("puts a field's value where a browser reads it", () => {
    const options = ['a', 'b'].map((value) =>
      h('option', { props: { value } }),
    );
    expect(html(h('select', { props: { value: 'b' } }, options))).toBe(
      '<select><option value="a"></option><option value="b" selected=""></option></select>',
    );
    expect(
      html(
        h('select', { props: { value: 'two' } }, [
          h('option', 'one'),
          h('option', ' two '),
        ]),
      ),
    ).toBe(
      '<select><option>one</option><option selected=""> two </option></select>',
    );
    expect(html(h('textarea', { props: { value: '\n</textarea>' } }))).toBe(
      '<textarea>\n\n&lt;/textarea&gt;</textarea>',
    );
    expect(html(h('input', { props: { value: '"' } }))).toBe(
      '<input value="&quot;">',
    );
  });

  it('writes innerHTML as it is, and lets no text end a script or a style', () => {
    expect(html(h('p', { props: { innerHTML: '<b>x</b>' } }))).toBe(
      '<p><b>x</b></p>',
    );
    expect(html(h('script', 'a < b; "</SCRIPT>"'))).toBe(
      '<script>a < b; "<\\/SCRIPT>"</script>',
    );
    expect(html(h('style', 'a > b {}'))).toBe('<style>a > b {}</style>');
  });

  it('keeps the case of SVG names', () => {
    expect(
      html(h('svg', { attrs: { viewBox: '0 0 1 1' } }, [h('linearGradient')])),
    ).toBe('<svg viewBox="0 0 1 1"><linearGradient></linearGradient></svg>');
  });

  it('writes custom elements, text alone and nothing', () => {
    expect(html(h('x-y', { props: { items: [1] } }))).toBe('<x-y></x-y>');
    expect(html(View.part(() => 'a < b'))).toBe('a &lt; b');
    expect(html(View.part(() => null))).toBe('<!---->');
  });

  it('throws what a View throws', () => {
    expect(() =>
      html(
        h('div', [
          View.part(() => {
            throw new Error('broke');
          }),
        ]),
      ),
    ).toThrow('broke');
  });
});
