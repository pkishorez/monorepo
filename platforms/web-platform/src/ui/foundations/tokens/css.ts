import { THEME_ATTRIBUTE, comment, header } from '../shared/index.ts';
import { THEME_DEFINITIONS } from './themes.ts';
import { TOKEN_GROUPS, TOKENS } from './tokens.ts';
import type { ThemeDefinition } from './tokens.ts';

/*
 * `tokens.css`, rendered from the token list and the themes: shadcn's
 * names made into Tailwind utilities, then each theme's values on the
 * element marked with its name. `pnpm generate` writes it to disk; the
 * tokens test fails while the file on disk differs from this.
 */

const HEADER = header({
  from: 'tokens.ts and themes/',
  test: 'tokens',
  about: `shadcn's names made into Tailwind utilities, then every theme's values. A theme applies to the element marked \`${THEME_ATTRIBUTE}\` and all inside it.`,
});

const RADII = [
  '  --radius-sm: calc(var(--radius) * 0.6);',
  '  --radius-md: calc(var(--radius) * 0.8);',
  '  --radius-lg: var(--radius);',
  '  --radius-xl: calc(var(--radius) * 1.4);',
  '  --radius-2xl: calc(var(--radius) * 1.8);',
  '  --radius-3xl: calc(var(--radius) * 2.2);',
  '  --radius-4xl: calc(var(--radius) * 2.6);',
];

const colors = TOKEN_GROUPS.filter((group) => group.kind !== 'radius').flatMap(
  (group) =>
    group.swatches.flatMap((swatch) =>
      swatch.text ? [swatch.token, swatch.text] : [swatch.token],
    ),
);

const utilities = (): string =>
  [
    '@theme inline {',
    ...colors.map((name) => `  --color-${name}: var(--${name});`),
    ...RADII,
    '}',
  ].join('\n');

/**
 * `dark:`, inside any theme whose scheme is dark, for an app's own
 * drawing that must tell light from dark, such as an illustration.
 * Components never use it: the tokens already change with the theme.
 */
const darkVariant = (): string => {
  const dark = THEME_DEFINITIONS.filter((entry) => entry.scheme === 'dark')
    .map((entry) => `[${THEME_ATTRIBUTE}='${entry.name}']`)
    .flatMap((selector) => [selector, `${selector} *`]);
  return [
    comment(
      "`dark:` applies inside every theme whose scheme is dark, for an app's own drawing. Components never use it.",
    ),
    `@custom-variant dark (&:where(${dark.join(', ')}));`,
  ].join('\n');
};

const theme = ({ name, scheme, about, values }: ThemeDefinition): string =>
  [
    comment(`${name[0]!.toUpperCase()}${name.slice(1)}: ${about}`),
    `[${THEME_ATTRIBUTE}='${name}'] {`,
    `  color-scheme: ${scheme};`,
    ...TOKENS.map((token) => `  --${token}: ${values[token]};`),
    '}',
  ].join('\n');

/** The whole of `tokens.css`: the utilities, then every theme. */
export const renderTokensCss = (): string =>
  `${[HEADER, utilities(), darkVariant(), ...THEME_DEFINITIONS.map(theme)].join('\n\n')}\n`;
