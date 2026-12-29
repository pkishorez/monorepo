import { THEME_ATTRIBUTE, header } from '../shared/index.ts';
import {
  DURATIONS,
  EASINGS,
  LOADING_AFTER,
  PAIR,
  PAIR_CURVE,
  PUNCH,
} from './motion.ts';

const HEADER = header({
  from: 'motion.ts',
  test: 'motion',
  about: `Our curves for Tailwind's \`ease-out\`, \`ease-in-out\` and \`ease-in\`, on the element marked \`${THEME_ATTRIBUTE}\` and all inside it. And \`animate-shown-late\`, for what says something is loading: it fades in only once the wait is long. \`animate-pair-*\` moves the two dots of a \`Spinner\`, and \`animate-loader-*\` is a \`Loader\` letting go.`,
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

const CURVE = [
  '    linear(',
  PAIR_CURVE.map((far) => `      ${Number(far.toFixed(4))}`).join(',\n'),
  '    )',
].join('\n');

const half = `calc(var(--pair-cycle, ${PAIR.quickMs}ms) / 2)`;

const dot = (name: string, side: 1 | -1): string =>
  [
    `  --animate-pair-${name}: pair-${name} ${half}\n${CURVE}\n    infinite alternate-reverse;`,
    '',
    `  @keyframes pair-${name} {`,
    '    from {',
    `      transform: translateX(0%) scale(${PAIR.together});`,
    '    }',
    '    to {',
    `      transform: translateX(${side * PAIR.reach}%) scale(1);`,
    '    }',
    '  }',
  ].join('\n');

const pair = (): string =>
  ['@theme inline {', dot('front', -1), '', dot('back', 1), '}'].join('\n');

const loader = (): string => {
  const { markMs, fadeMs, contentMs, contentAfterMs, scale, from } = PUNCH;
  const away = `loader-away ${fadeMs}ms linear`;
  const seen = `loader-seen ${contentMs}ms ease-out ${contentAfterMs}ms backwards`;
  return [
    '@theme {',
    `  --animate-loader-mark:\n    loader-rush ${markMs}ms cubic-bezier(0.45, 0, 0.85, 0.5) forwards,\n    ${away} ${markMs - fadeMs}ms forwards;`,
    `  --animate-loader-away: ${away} forwards;`,
    `  --animate-loader-content:\n    ${seen},\n    loader-forward ${contentMs}ms cubic-bezier(${OUT}) ${contentAfterMs}ms backwards;`,
    `  --animate-loader-seen: ${seen};`,
    '',
    '  @keyframes loader-rush {',
    '    to {',
    `      transform: scale(${scale});`,
    '    }',
    '  }',
    '  @keyframes loader-away {',
    '    to {',
    '      opacity: 0;',
    '    }',
    '  }',
    '  @keyframes loader-seen {',
    '    from {',
    '      opacity: 0;',
    '    }',
    '  }',
    '  @keyframes loader-forward {',
    '    from {',
    `      transform: scale(${from});`,
    '    }',
    '  }',
    '}',
  ].join('\n');
};

/** The whole of `motion.css`: the curves on the marked element, what shows late, and how loading moves. */
export const renderMotionCss = (): string =>
  `${[HEADER, shownLate(), pair(), loader(), marked()].join('\n\n')}\n`;
