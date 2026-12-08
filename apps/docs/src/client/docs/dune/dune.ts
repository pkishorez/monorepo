import type { DuneSlug as Slug } from '../../../shared/index.ts';
import { page } from '../page.ts';
import type { Page } from '../page.ts';
import introduction, {
  headings as introductionHeadings,
} from './get-started/introduction/introduction.mdx';
import quickStart, {
  headings as quickStartHeadings,
} from './get-started/quick-start/quick-start.mdx';
import htmlCanvas, {
  headings as htmlCanvasHeadings,
} from './canvas/html-canvas/html-canvas.mdx';
import light, { headings as lightHeadings } from './canvas/light/light.mdx';
import lamps, { headings as lampsHeadings } from './canvas/lamps/lamps.mdx';
import support, {
  headings as supportHeadings,
} from './canvas/support/support.mdx';
import lighting, {
  headings as lightingHeadings,
} from './effects/lighting/lighting.mdx';
import yourEffect, {
  headings as yourEffectHeadings,
} from './effects/your-effect/your-effect.mdx';
import inputs, {
  headings as inputsHeadings,
} from './effects/inputs/inputs.mdx';

/** dune's written docs pages, by slug. */
export const DUNE: Readonly<Record<Slug, Page>> = {
  introduction: page(introduction, introductionHeadings),
  'quick-start': page(quickStart, quickStartHeadings),
  'html-canvas': page(htmlCanvas, htmlCanvasHeadings),
  light: page(light, lightHeadings),
  lamps: page(lamps, lampsHeadings),
  support: page(support, supportHeadings),
  lighting: page(lighting, lightingHeadings),
  'your-effect': page(yourEffect, yourEffectHeadings),
  inputs: page(inputs, inputsHeadings),
};
