import { THEME_ATTRIBUTE, header } from '../shared/index.ts';
import { DURATIONS, EASINGS, LOADING_AFTER } from './motion.ts';

const HEADER = header({
  from: 'motion.ts',
  test: 'motion',
  about: `Our curves for Tailwind's \`ease-out\`, \`ease-in-out\` and \`ease-in\`, on the element marked \`${THEME_ATTRIBUTE}\` and all inside it. And \`animate-shown-late\`, for what says something is loading: it fades in only once the wait is long.`,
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

const FADE = DURATIONS.find(({ title }) => title === 'Float')!.ms;

const OUT = EASINGS.find(({ name }) => name === 'out')!.curve.join(', ');

const shownLate = (): string =>
  [
    '@theme {',
    `  --animate-shown-late: shown-late ${FADE}ms cubic-bezier(${OUT}) ${LOADING_AFTER}ms\n    backwards;`,
    '',
    '  @keyframes shown-late {',
    '    from {',
    '      opacity: 0;',
    '    }',
    '  }',
    '}',
  ].join('\n');

/** The whole of `motion.css`: the curves on the marked element, and what shows late. */
export const renderMotionCss = (): string =>
  `${[HEADER, shownLate(), marked()].join('\n\n')}\n`;
