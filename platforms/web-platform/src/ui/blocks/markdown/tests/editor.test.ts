// @vitest-environment jsdom
import { Editor } from '@tiptap/react';
import type { ChainedCommands } from '@tiptap/react';
import { afterEach, describe, expect, it } from 'vitest';
import { extensionsFor, markdownOf } from '../editor/extensions.ts';

/*
 * MarkdownEditor's value is Markdown in and Markdown out. What its
 * toolbar can make reads back as it was written, and Markdown loaded and
 * saved again comes out as it went in: a letter written as plain text
 * before the editor wrote Markdown too.
 */

const made: Editor[] = [];

afterEach(() => {
  for (const editor of made.splice(0)) editor.destroy();
});

const editorOf = (markdown: string) => {
  const editor = new Editor({
    extensions: extensionsFor(''),
    content: markdown,
    contentType: 'markdown',
  });
  made.push(editor);
  return editor;
};

/** What an editor holds, but the empty line kept after its last block. */
const blocksOf = (editor: Editor) => {
  const content = editor.getJSON().content ?? [];
  const last = content.at(-1);
  return last?.type === 'paragraph' && last.content === undefined
    ? content.slice(0, -1)
    : content;
};

/** Markdown through the editor and out again. */
const throughEditor = (markdown: string) => markdownOf(editorOf(markdown));

/** Markdown made by a toolbar command on all of `text`. */
const formatted = (
  text: string,
  command: (chain: ChainedCommands) => ChainedCommands,
) => {
  const editor = editorOf(text);
  command(editor.chain().selectAll()).run();
  return editor;
};

describe('the toolbar', () => {
  const cases: ReadonlyArray<
    readonly [string, (chain: ChainedCommands) => ChainedCommands, string]
  > = [
    ['bold', (chain) => chain.toggleBold(), '**I love you**'],
    ['italic', (chain) => chain.toggleItalic(), '*I love you*'],
    ['code', (chain) => chain.toggleCode(), '`I love you`'],
    ['heading 1', (chain) => chain.setHeading({ level: 1 }), '# I love you'],
    ['heading 2', (chain) => chain.setHeading({ level: 2 }), '## I love you'],
    ['heading 3', (chain) => chain.setHeading({ level: 3 }), '### I love you'],
    ['a bulleted list', (chain) => chain.toggleBulletList(), '- I love you'],
    ['a numbered list', (chain) => chain.toggleOrderedList(), '1. I love you'],
    ['a quote', (chain) => chain.toggleBlockquote(), '> I love you'],
    [
      'a link',
      (chain) => chain.setLink({ href: 'https://example.com' }),
      '[I love you](https://example.com)',
    ],
  ];

  it.each(cases)(
    'writes %s as Markdown that reads back the same',
    (_name, command, markdown) => {
      const editor = formatted('I love you', command);
      expect(markdownOf(editor)).toBe(markdown);
      const again = editorOf(markdown);
      expect(blocksOf(again)).toEqual(blocksOf(editor));
      expect(markdownOf(again)).toBe(markdown);
    },
  );

  it('keeps everything it can make, together, as it was', () => {
    const letter = [
      '# For Sam',
      '',
      'Some **bold**, some *italic*, some ***both*** and `a word`.',
      '',
      '## What I want you to have',
      '',
      '- my books',
      '- the **piano**',
      '  - and its stool',
      '',
      '### In order',
      '',
      '1. first',
      '2. second',
      '',
      '> Be kind,',
      '> always.',
      '',
      'Read [this](https://example.com/a?b=c) when you can.',
    ].join('\n');
    expect(throughEditor(letter)).toBe(letter);
  });
});

describe('Markdown written before', () => {
  it.each([
    'Dear Sam,\nI hope you are well.\n\nLove,\nMom',
    'One line.',
    'Lines\nunder\neach other',
    'Paragraphs\n\nfar\n\napart',
    'A gap\n\n\n\nof blank lines',
    'Hello, it’s me — “quoted” and 100% sure; 3 + 4 = 7!',
    '',
  ])('loads and saves unchanged: %j', (text) => {
    expect(throughEditor(text)).toBe(text);
  });

  it('keeps a single newline as a line break in the editor', () => {
    const editor = editorOf('Dear Sam,\nI hope');
    expect(editor.getText()).toBe('Dear Sam,\nI hope');
  });
});

describe('pasting', () => {
  const paste = (editor: Editor, text: string, html = '') => {
    const data = new Map([
      ['text/plain', text],
      ['text/html', html],
    ]);
    const event = Object.assign(new Event('paste'), {
      clipboardData: { getData: (type: string) => data.get(type) ?? '' },
    }) as unknown as ClipboardEvent;
    return editor.view.someProp('handlePaste', (handle) =>
      handle(editor.view, event, editor.state.doc.slice(0, 0)),
    );
  };

  it('formats Markdown pasted as text', () => {
    const editor = editorOf('');
    expect(paste(editor, '# Title\n\nSome **bold** words')).toBe(true);
    expect(markdownOf(editor)).toBe('# Title\n\nSome **bold** words');
  });

  it('leaves plain words, and formatted HTML, to the paste it would be', () => {
    const editor = editorOf('');
    expect(paste(editor, 'just words')).toBeFalsy();
    expect(
      paste(editor, '**bold**', '<p><strong>bold</strong></p>'),
    ).toBeFalsy();
  });
});
