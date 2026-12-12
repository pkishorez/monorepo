import { THEME_ATTRIBUTE, header } from '../shared/index.ts';
import { FONT_FAMILIES, INTER_FALLBACK, TEXT_ROLES } from './type.ts';
import type { TextRole } from './type.ts';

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

const declaration = (indent: string, name: string, value: string): string =>
  `${indent}${name}: ${value};`.length <= 80
    ? `${indent}${name}: ${value};`
    : `${indent}${name}:\n${indent}  ${value};`;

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
