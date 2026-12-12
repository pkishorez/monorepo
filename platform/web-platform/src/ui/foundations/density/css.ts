import { comment, header } from '../shared/index.ts';
import { CONTROL_TEXT, SIZES } from './density.ts';
import type { TextSetting } from './density.ts';

const HEADER = header({
  from: 'density.ts',
  test: 'density',
  about:
    'Every size as a spacing value, such as `h-control`, and `text-control`, at their touch values; then the same variables at their mouse values under a fine pointer.',
});

const rem = (px: number): string => `${px / 16}rem`;

const MOUSE = '(pointer: fine)';

const text = (indent: string, name: string, setting: TextSetting) => [
  `${indent}--text-${name}: ${rem(setting.size)};`,
  `${indent}--text-${name}--line-height: calc(${setting.leading} / ${setting.size});`,
  `${indent}--text-${name}--font-weight: ${setting.weight};`,
];

const touch = (): string =>
  [
    '@theme {',
    ...SIZES.map((size) => `  --spacing-${size.name}: ${rem(size.touch)};`),
    ...text('  ', CONTROL_TEXT.name, CONTROL_TEXT.touch),
    '}',
  ].join('\n');

const mouse = (): string =>
  [
    '@layer base {',
    `  @media ${MOUSE} {`,
    '    :root,',
    '    :host {',
    ...SIZES.filter((size) => size.mouse !== size.touch).map(
      (size) => `      --spacing-${size.name}: ${rem(size.mouse)};`,
    ),
    ...text('      ', CONTROL_TEXT.name, CONTROL_TEXT.mouse),
    '    }',
    '  }',
    '}',
  ].join('\n');

/** The whole of `density.css`: the touch values, then the mouse values. */
export const renderDensityCss = (): string =>
  `${[
    HEADER,
    touch(),
    comment('Under a mouse or a trackpad: shadcn’s sizes, and 14px text.'),
    mouse(),
  ].join('\n\n')}\n`;
