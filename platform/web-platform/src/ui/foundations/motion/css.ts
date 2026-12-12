import { THEME_ATTRIBUTE, header } from '../shared/index.ts';
import { EASINGS } from './motion.ts';

const HEADER = header({
  from: 'motion.ts',
  test: 'motion',
  about: `Our curves for Tailwind's \`ease-out\`, \`ease-in-out\` and \`ease-in\`, on the element marked \`${THEME_ATTRIBUTE}\` and all inside it.`,
});

const marked = (): string =>
  [
    '@layer base {',
    `  [${THEME_ATTRIBUTE}] {`,
    ...EASINGS.map(
      (easing) =>
        `    --ease-${easing.name}: cubic-bezier(${easing.curve.join(', ')});`,
    ),
    '  }',
    '}',
  ].join('\n');

/** The whole of `motion.css`: the curves on the marked element. */
export const renderMotionCss = (): string =>
  `${[HEADER, marked()].join('\n\n')}\n`;
