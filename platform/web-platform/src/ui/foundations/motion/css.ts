import { THEME_ATTRIBUTE, header } from '../shared/index.ts';
import {
  DURATIONS,
  EASINGS,
  LAND_CURVE,
  LOADING_AFTER,
  PAIR,
  PAIR_CURVE,
  PRESS,
  PUNCH,
  SAVED,
} from './motion.ts';

const HEADER = header({
  from: 'motion.ts',
  test: 'motion',
  about: `Our curves for Tailwind's \`ease-out\`, \`ease-in-out\` and \`ease-in\`, on the element marked \`${THEME_ATTRIBUTE}\` and all inside it. And \`animate-shown-late\`, for what says something is loading: it fades in only once the wait is long. \`animate-pair-*\` moves the two dots of a \`Spinner\`, and \`animate-loader-*\` is a \`Loader\` coming in, seen for long enough to be read, and letting go. \`animate-saved\` is the check of a change that arrived: it lands, is seen, and goes. \`press\` is how a control answers a finger: down at once while it is \`data-pressed\`, then landing with \`ease-land\`. \`--press-depth\` is how far it goes, and \`--press-weight\` how much more a small control does. Under a mouse it goes a third as far, and lands without going past.`,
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
  const { shownMs, markMs, fadeMs, contentMs, contentAfterMs, scale, from } =
    PUNCH;
  const settled = Math.round((FADE / shownMs) * 100);
  const away = `loader-away ${fadeMs}ms linear`;
  const seen = `loader-seen ${contentMs}ms ease-out ${contentAfterMs}ms backwards`;
  return [
    '@theme {',
    `  --animate-loader-mark:\n    loader-rush ${markMs}ms cubic-bezier(0.45, 0, 0.85, 0.5) forwards,\n    ${away} ${markMs - fadeMs}ms forwards;`,
    `  --animate-loader-away: ${away} forwards;`,
    `  --animate-loader-content:\n    ${seen},\n    loader-forward ${contentMs}ms cubic-bezier(${OUT}) ${contentAfterMs}ms backwards;`,
    `  --animate-loader-seen: ${seen};`,
    ...['', '-still'].flatMap((still) => [
      `  --animate-loader-shown${still}: loader-shown${still} ${shownMs}ms ease-out backwards;`,
      `  --animate-loader-shown-late${still}: loader-shown${still} ${shownMs}ms ease-out ${LOADING_AFTER}ms${still === '' ? ' ' : '\n    '}backwards;`,
    ]),
    '',
    '  @keyframes loader-shown {',
    '    from {',
    '      opacity: 0;',
    '      transform: scale(0.9);',
    '    }',
    `    ${settled}% {`,
    '      opacity: 1;',
    '      transform: none;',
    '    }',
    '  }',
    '  @keyframes loader-shown-still {',
    '    from {',
    '      opacity: 0;',
    '    }',
    `    ${settled}% {`,
    '      opacity: 1;',
    '    }',
    '  }',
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

const land = (): string =>
  [
    '@theme {',
    '  --ease-land: linear(',
    LAND_CURVE.map((far) => `    ${Number(far.toFixed(4))}`).join(',\n'),
    '  );',
    '}',
  ].join('\n');

const saved = (): string => {
  const { shownMs, landed, leaves, from } = SAVED;
  return [
    '@theme {',
    `  --animate-saved: saved ${shownMs}ms both;`,
    `  --animate-saved-still: saved-still ${shownMs}ms both;`,
    '',
    '  @keyframes saved {',
    '    from {',
    '      opacity: 0;',
    `      transform: scale(${from});`,
    '      animation-timing-function: var(--ease-land);',
    '    }',
    `    ${landed}%,`,
    `    ${leaves}% {`,
    '      opacity: 1;',
    '      transform: none;',
    '    }',
    '    to {',
    '      opacity: 0;',
    '    }',
    '  }',
    '  @keyframes saved-still {',
    '    from,',
    '    to {',
    '      opacity: 0;',
    '    }',
    `    ${landed}%,`,
    `    ${leaves}% {`,
    '      opacity: 1;',
    '    }',
    '  }',
    '}',
  ].join('\n');
};

const press = (): string => {
  const depth = `var(--press-depth, ${PRESS.depth})`;
  return [
    '@utility press {',
    '  transition:',
    `    color 150ms cubic-bezier(${OUT}),`,
    `    background-color 150ms cubic-bezier(${OUT}),`,
    `    border-color 150ms cubic-bezier(${OUT}),`,
    `    filter 250ms cubic-bezier(${OUT}),`,
    `    scale ${PRESS.landMs}ms var(--ease-land);`,
    '',
    '  @variant pointer-fine {',
    `    transition-duration: ${PRESS.mouse.landMs}ms;`,
    `    transition-timing-function: cubic-bezier(${OUT});`,
    '  }',
    '',
    '  &:is([data-pressed], :focus-visible:active) {',
    `    filter: brightness(calc(1 + ${depth} * 2));`,
    `    transition-duration: ${PRESS.downMs}ms;`,
    '    transition-timing-function: ease-out;',
    '',
    '    @variant motion-safe {',
    `      scale: calc(1 + ${depth} * var(--press-weight, 1));`,
    '',
    '      @variant pointer-fine {',
    '        scale: calc(',
    `          1 + ${depth} * var(--press-weight, 1) * ${PRESS.mouse.share}`,
    '        );',
    '      }',
    '    }',
    '  }',
    '}',
  ].join('\n');
};

/** The whole of `motion.css`: the curves on the marked element, what shows late, how loading moves, and how a press does. */
export const renderMotionCss = (): string =>
  `${[HEADER, shownLate(), pair(), loader(), land(), saved(), press(), marked()].join('\n\n')}\n`;
