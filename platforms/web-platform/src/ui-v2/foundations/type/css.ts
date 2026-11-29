import { THEME_ATTRIBUTE, header } from '../shared/index.ts';
import { FONT_FAMILIES, INTER_FALLBACK, TEXT_ROLES } from './type.ts';
import type { TextRole } from './type.ts';

/*
 * `type.css`, rendered from the type list: the roles made into Tailwind
 * utilities, the fallback that keeps text still while Inter loads, and
 * the families and text rules on every element marked with a theme. The
 * families are set there, not in `@theme`, so a page still drawn by the
 * old UI keeps its own outside the marked part.
 */

const HEADER = header({
  from: 'type.ts',
  test: 'type',
  about: `Every text role as a Tailwind utility, such as \`text-body\`, then the families and the text rules on the element marked \`${THEME_ATTRIBUTE}\` and all inside it.`,
});

const rem = (px: number): string => `${px / 16}rem`;

const role = ({ name, size, leading, weight, tracking }: TextRole) => [
  `  --text-${name}: ${rem(size)};`,
  `  --text-${name}--line-height: calc(${leading} / ${size});`,
  `  --text-${name}--font-weight: ${weight};`,
  `  --text-${name}--letter-spacing: ${tracking}em;`,
];

const utilities = (): string =>
  ['@theme {', ...TEXT_ROLES.flatMap(role), '}'].join('\n');

const fallback = (): string =>
  [
    '@font-face {',
    `  font-family: '${INTER_FALLBACK.family}';`,
    `  src: local('${INTER_FALLBACK.local}');`,
    `  ascent-override: ${INTER_FALLBACK.ascent};`,
    `  descent-override: ${INTER_FALLBACK.descent};`,
    `  line-gap-override: ${INTER_FALLBACK.lineGap};`,
    `  size-adjust: ${INTER_FALLBACK.sizeAdjust};`,
    '}',
  ].join('\n');

// A declaration as the formatter writes it, so formatting the file on
// commit changes nothing: past 80 columns, the value goes on a line of
// its own.
const declaration = (indent: string, name: string, value: string): string =>
  `${indent}${name}: ${value};`.length <= 80
    ? `${indent}${name}: ${value};`
    : `${indent}${name}:\n${indent}  ${value};`;

// In the base layer, so a utility such as `font-mono` on the marked
// element itself still wins.
const marked = (): string =>
  [
    '@layer base {',
    `  [${THEME_ATTRIBUTE}] {`,
    ...FONT_FAMILIES.map((family) =>
      declaration('    ', `--font-${family.name}`, family.stack.join(', ')),
    ),
    '    font-family: var(--font-sans);',
    '    font-synthesis: none;',
    '    -webkit-font-smoothing: antialiased;',
    '    -moz-osx-font-smoothing: grayscale;',
    '  }',
    '}',
  ].join('\n');

/** The whole of `type.css`: the roles, the fallback, then the marked element's text. */
export const renderTypeCss = (): string =>
  `${[HEADER, utilities(), fallback(), marked()].join('\n\n')}\n`;
