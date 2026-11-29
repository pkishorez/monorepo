import type { WebPlatformSlug as Slug } from '../../../shared/index.ts';
import { page } from '../page.ts';
import type { Page } from '../page.ts';
import tokens, {
  headings as tokensHeadings,
} from './foundations/tokens/tokens.mdx';
import motion, {
  headings as motionHeadings,
} from './foundations/motion/motion.mdx';
import type_, { headings as typeHeadings } from './foundations/type/type.mdx';
import button, {
  headings as buttonHeadings,
} from './components/button/button.mdx';
import composition, {
  headings as compositionHeadings,
} from '@kestack/web-platform/ui/composition.md';

/*
 * Every written web-platform docs page, by slug. A slug in the table of
 * contents with no page here does not compile.
 */

export const WEB_PLATFORM: Record<Slug, Page> = {
  tokens: page(tokens, tokensHeadings),
  type: page(type_, typeHeadings),
  motion: page(motion, motionHeadings),
  button: page(button, buttonHeadings),
  composition: page(composition, compositionHeadings),
};
