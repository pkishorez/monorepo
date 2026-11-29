import { header } from '../shared/index.ts';
import { LAYERS, STACK } from './layers.ts';

/*
 * `layers.css`, rendered from the layer list: a Tailwind utility for
 * each layer above the page, `z-sticky`, `z-overlay` and `z-lifted`, and
 * `z-stack` for a pile inside a component. The page needs none. They are utilities, not theme values, so
 * they exist only where a class names them and never reach the deprecated
 * UI's own z-index classes.
 */

const HEADER = header({
  from: 'layers.ts',
  test: 'layers',
  about:
    'The only z-index values the new UI uses: one utility per layer above the page, lowest first, and one for the order of a pile inside a component.',
});

const utility = ({ name, z }: (typeof LAYERS)[number]): string =>
  [`@utility z-${name} {`, `  z-index: ${z};`, '}'].join('\n');

const stack = (): string =>
  [
    `@utility z-${STACK.name} {`,
    `  z-index: calc(${STACK.size} - var(--stack-index, 0));`,
    '}',
  ].join('\n');

/** The whole of `layers.css`: one utility per layer, then the stack. */
export const renderLayersCss = (): string =>
  `${[HEADER, ...LAYERS.filter((layer) => layer.z > 0).map(utility), stack()].join('\n\n')}\n`;
