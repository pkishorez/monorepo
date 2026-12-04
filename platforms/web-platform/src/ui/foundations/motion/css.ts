import { THEME_ATTRIBUTE, header } from '../shared/index.ts';
import { EASINGS } from './motion.ts';

/*
 * `motion.css`, rendered from the motion list: our values for Tailwind's
 * easing names, on every element marked with a theme. They are set there,
 * not in `@theme`, so a page still drawn by the deprecated UI keeps Tailwind's
 * own curves outside the marked part. The durations need nothing: they are
 * Tailwind's `duration-*` classes as they are.
 */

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
