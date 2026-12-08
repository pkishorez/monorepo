import { Extension } from '@tiptap/react';
import type { Editor } from '@tiptap/react';
import { Placeholder } from '@tiptap/extensions';
import { Markdown } from '@tiptap/markdown';
import { Plugin } from '@tiptap/pm/state';
import StarterKit from '@tiptap/starter-kit';

/*
 * What the editor knows: what Markdown can write and the Markdown block
 * draws, and nothing more. Underline has no Markdown, so it is left out.
 * Typing Markdown formats it as it goes (`# `, `**…**`, `- `, `> `), as
 * TipTap's input rules do. A link is not followed on a click, so it can
 * be edited; a web address typed or pasted becomes one.
 */

/**
 * Text that reads as Markdown: a heading, a list, a quote or a fence at
 * a line's start, or bold, code or a link inside one.
 */
const MARKDOWN =
  /(^|\n) {0,3}(#{1,6} |[-*+] |\d{1,9}[.)] |> ?|```)|\*\*\S|`[^`\n]+`|\[[^\]\n]+\]\([^)\s]+\)/;

/** HTML that carries formatting of its own, which a paste then keeps. */
const FORMATTED = /<(strong|b|em|i|h[1-6]|ul|ol|blockquote|a|code|pre)[\s>]/i;

/**
 * Text pasted that reads as Markdown goes in formatted, unless it came
 * with HTML that is formatted already, as a copy from a web page does: that
 * pastes as the rich text it is.
 */
const MarkdownPaste = Extension.create({
  name: 'markdownPaste',
  addProseMirrorPlugins() {
    const { editor } = this;
    return [
      new Plugin({
        props: {
          handlePaste: (_view, event) => {
            const text = event.clipboardData?.getData('text/plain') ?? '';
            const html = event.clipboardData?.getData('text/html') ?? '';
            if (!MARKDOWN.test(text) || FORMATTED.test(html)) return false;
            return editor.commands.insertContent(text, {
              contentType: 'markdown',
            });
          },
        },
      }),
    ];
  },
});

/**
 * ⌘ or Ctrl with Enter is left to the page around the editor, as a form
 * sends on it, instead of breaking the line.
 */
const SendKey = Extension.create({
  name: 'sendKey',
  priority: 1000,
  addKeyboardShortcuts: () => ({ 'Mod-Enter': () => true }),
});

/** Every extension of an editor, with what it shows while empty. */
export const extensionsFor = (placeholder: string) => [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    underline: false,
    link: {
      openOnClick: false,
      autolink: true,
      defaultProtocol: 'https',
    },
  }),
  Markdown,
  MarkdownPaste,
  SendKey,
  Placeholder.configure({ placeholder }),
];

/**
 * The Markdown an editor holds, without the blank lines at its end that
 * the empty line kept after a last heading, list or quote would write.
 */
export const markdownOf = (editor: Editor) =>
  editor.getMarkdown().replace(/\n+$/, '');
