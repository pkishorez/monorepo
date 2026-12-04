import { LanguageDescription } from '@codemirror/language';
import type { Language } from '@codemirror/language';
import { languages } from '@codemirror/language-data';
import { highlightTree, tagHighlighter } from '@lezer/highlight';
import { TOKEN_CLASSES } from './styles.ts';

/*
 * Source cut into lines of words, each word with the class it is drawn
 * in, by Lezer, the parser CodeMirror reads code with. A language is
 * found by its name, an alias, an extension or a file's name, from
 * CodeMirror's list of every language it knows, and its parser is
 * fetched only when code in it is first drawn, once. Text past `MOST` is
 * left plain: parsing it would hold the page.
 */

/** One run of text, and the class it is drawn in: empty for plain text. */
export type Word = { readonly text: string; readonly className: string };

/** One line of source, as its words. */
export type Line = ReadonlyArray<Word>;

export type Parser = Language['parser'];

/** The most text highlighted at once; more is shown plain. */
export const MOST = 100_000;

const HIGHLIGHTER = tagHighlighter(TOKEN_CLASSES);

/**
 * The language `name` says: "TypeScript", "ts", "tsx", "py", "bash", or
 * a file's name such as "src/main.rs". Null when none is known.
 */
export const languageOf = (
  name: string | undefined,
): LanguageDescription | null => {
  const said = name?.trim() ?? '';
  if (said === '') return null;
  return (
    LanguageDescription.matchLanguageName(languages, said, false) ??
    LanguageDescription.matchFilename(languages, said) ??
    LanguageDescription.matchFilename(languages, `file.${said}`)
  );
};

/** The language's parser: at once if it is loaded, or once it is. */
export const parserOf = (
  language: LanguageDescription,
): Parser | Promise<Parser> =>
  language.support?.language.parser ??
  language.load().then((support) => support.language.parser);

/** Source as lines of plain words: how it shows before it is highlighted. */
export const plainLines = (code: string): ReadonlyArray<Line> =>
  code.split('\n').map((text) => [{ text, className: '' }]);

/** Source as lines of words, each in the class of what it is. */
export const highlightLines = (
  code: string,
  parser: Parser,
): ReadonlyArray<Line> => {
  const lines: Word[][] = [[]];
  let at = 0;
  // Adds the text from where the last run ended to `to`, a line at a time.
  const add = (to: number, className: string) => {
    code
      .slice(at, to)
      .split('\n')
      .forEach((text, each) => {
        if (each > 0) lines.push([]);
        if (text !== '') lines.at(-1)!.push({ text, className });
      });
    at = to;
  };
  highlightTree(parser.parse(code), HIGHLIGHTER, (from, to, classes) => {
    if (from > at) add(from, '');
    add(to, classes);
  });
  add(code.length, '');
  return lines;
};
