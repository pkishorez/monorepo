import {
  createHighlighterCoreSync,
  type HighlighterCore,
  type ThemeRegistration,
} from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';
import typescript from 'shiki/langs/typescript.mjs';
import type { Colour } from '../../theme/index.ts';

const inkFor = (colour: Colour) => `var(--${colour})`;

const paint = (colour: Colour, ...scope: readonly string[]) => ({
  scope: [...scope],
  settings: { foreground: inkFor(colour) },
});

const THEME: ThemeRegistration = {
  name: 'film',
  type: 'light',
  colors: {
    'editor.foreground': inkFor('codeText'),
    'editor.background': inkFor('editor'),
  },
  tokenColors: [
    paint('codeKeyword', 'keyword', 'storage'),
    paint('codeName', 'entity.name.function', 'support.type.primitive'),
    paint('codeValue', 'constant.language', 'constant.numeric'),
    paint(
      'codeQuiet',
      'punctuation',
      'meta.brace',
      'keyword.operator',
      'comment',
    ),
    paint(
      'codeKeyword',
      'keyword.operator.new',
      'keyword.operator.expression',
      'storage.type.function.arrow',
    ),
    paint('codeString', 'string', 'punctuation.definition.string'),
  ],
};

let made: HighlighterCore | undefined;

const highlighter = () =>
  (made ??= createHighlighterCoreSync({
    themes: [THEME],
    langs: [typescript],
    engine: createJavaScriptRegexEngine(),
  }));

const colourIn = (ink = '') =>
  (/--(\w+)/.exec(ink)?.[1] ?? 'codeText') as Colour;

export const colourAt = (source: string) => {
  const tokens = highlighter()
    .codeToTokensBase(source, { lang: 'typescript', theme: 'film' })
    .flat()
    .map(({ offset, content, color }) => ({
      from: offset,
      to: offset + content.length,
      colour: colourIn(color),
    }));
  return (at: number): Colour =>
    tokens.find(({ from, to }) => from <= at && at < to)?.colour ?? 'codeText';
};
