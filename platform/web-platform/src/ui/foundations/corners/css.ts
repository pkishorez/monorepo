import { THEME_ATTRIBUTE, header } from '../shared/index.ts';
import { CORNERS } from './corners.ts';

const HEADER = header({
  from: 'corners.ts',
  test: 'corners',
  about: `A \`rounded-*\` utility per corner role, each drawn from the \`--radius\` of the element marked \`${THEME_ATTRIBUTE}\`.`,
});

const roles = (): string =>
  [
    '@theme inline {',
    ...CORNERS.map(({ name, value }) => `  --radius-${name}: ${value};`),
    '}',
  ].join('\n');

/** The whole of `corners.css`: a radius per role. */
export const renderCornersCss = (): string =>
  `${[HEADER, roles()].join('\n\n')}\n`;
