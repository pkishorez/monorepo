import { describe, expect, it } from 'vitest';
import { headTagsOf, htmlOf, scriptTagsOf } from '../document.ts';
import type { PageDrawing } from '../document.ts';

const drawing: PageDrawing = {
  assets: {
    base: '/',
    entry: {
      script: '/entry.js',
      styles: ['/entry.css'],
      preloads: ['/shared.js'],
    },
    views: {
      lab: {
        script: '/lab.js',
        styles: ['/entry.css', '/lab.css'],
        preloads: ['/shared.js', '/entry.js'],
      },
    },
  },
  metadata: { title: 'Salt & "pepper" <b>' },
  views: ['lab', 'unknown'],
  page: { path: '/', data: { '/_data/a.json': '</script>' } },
};

describe('the Document’s tags', () => {
  it('link each style and chunk once, the entry’s first, never the entry as a preload', () => {
    const links = headTagsOf(drawing).filter(({ tag }) => tag === 'link');
    expect(links.map(({ attributes }) => attributes['href'])).toEqual([
      '/entry.css',
      '/lab.css',
      '/shared.js',
      '/lab.js',
    ]);
  });

  it('as HTML escape text and attributes, and never close a script early', () => {
    const head = htmlOf(headTagsOf(drawing, 'width="1"'));
    expect(head).toContain('<meta charset="utf-8">');
    expect(head).toContain('content="width=&quot;1&quot;"');
    expect(head).toContain(
      '<title>Salt &amp; &quot;pepper&quot; &lt;b&gt;</title>',
    );
    const scripts = htmlOf(scriptTagsOf(drawing));
    expect(scripts.match(/<\/script>/g)).toHaveLength(2);
    const [, json] = /__kabuki_data__">(.*?)<\/script>/.exec(scripts)!;
    expect(JSON.parse(json!)).toEqual(drawing.page);
  });
});
