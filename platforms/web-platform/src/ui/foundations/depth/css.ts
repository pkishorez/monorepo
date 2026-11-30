import { THEME_ATTRIBUTE, comment, header } from '../shared/index.ts';
import { THEME_DEFINITIONS } from '../tokens/index.ts';
import { ELEVATIONS, HAIRLINE } from './depth.ts';

/*
 * `depth.css`, rendered from the depth list: a `shadow-*` utility for each
 * elevation, reading its `--elevation-*` variable, then the variables on
 * every element marked with a theme, the dark themes' after the light,
 * and the hairline, halved on a dense screen.
 */

const HEADER = header({
  from: 'depth.ts',
  test: 'depth',
  about: `A \`shadow-*\` utility per elevation, and \`--elevation-*\` and \`--${HAIRLINE.token}\` on the element marked \`${THEME_ATTRIBUTE}\` and all inside it.`,
});

const utility = ({ name }: (typeof ELEVATIONS)[number]): string =>
  [
    `@utility shadow-${name} {`,
    `  box-shadow: var(--elevation-${name});`,
    '}',
  ].join('\n');

const dark = (): string =>
  THEME_DEFINITIONS.filter((entry) => entry.scheme === 'dark')
    .map((entry) => `[${THEME_ATTRIBUTE}='${entry.name}']`)
    .join(',\n  ');

/**
 * One declaration, `indent` spaces in, as the formatter writes it: on one
 * line when it fits in 80 columns, else its name alone, then its value's
 * comma-separated parts packed onto lines two spaces further in.
 */
const declaration = (indent: number, name: string, value: string): string => {
  const pad = ' '.repeat(indent);
  const line = `${pad}${name}: ${value};`;
  if (line.length <= 80) return line;
  const inner = `${pad}  `;
  const parts = value.split(', ');
  const lines: Array<string> = [];
  for (const [index, part] of parts.entries()) {
    const piece = `${part}${index === parts.length - 1 ? ';' : ','}`;
    const last = lines.at(-1);
    if (last !== undefined && `${last} ${piece}`.length <= 80)
      lines[lines.length - 1] = `${last} ${piece}`;
    else lines.push(`${inner}${piece}`);
  }
  return [`${pad}${name}:`, ...lines].join('\n');
};

const values = (): string =>
  [
    '@layer base {',
    `  [${THEME_ATTRIBUTE}] {`,
    ...ELEVATIONS.map((each) =>
      declaration(4, `--elevation-${each.name}`, each.light),
    ),
    `    --${HAIRLINE.token}: ${HAIRLINE.width};`,
    '  }',
    `  ${dark()} {`,
    ...ELEVATIONS.map((each) =>
      declaration(4, `--elevation-${each.name}`, each.dark),
    ),
    '  }',
    `  @media (min-resolution: ${HAIRLINE.density}) {`,
    `    [${THEME_ATTRIBUTE}] {`,
    `      --${HAIRLINE.token}: ${HAIRLINE.dense};`,
    '    }',
    '  }',
    '}',
  ].join('\n');

/** The whole of `depth.css`: the utilities, then the values per scheme. */
export const renderDepthCss = (): string =>
  `${[
    HEADER,
    ...ELEVATIONS.map(utility),
    comment('Shadows in a light theme, a ring of light in a dark one.'),
    values(),
  ].join('\n\n')}\n`;
