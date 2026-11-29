import type { WebPlatformSlug as Slug } from '../../../shared/index.ts';
import { page } from '../page.ts';
import type { Page } from '../page.ts';
import tokens, {
  headings as tokensHeadings,
} from './foundations/tokens/tokens.mdx';

/*
 * Every written web-platform docs page, by slug. A slug in the table of
 * contents with no page here does not compile.
 */

export const WEB_PLATFORM: Record<Slug, Page> = {
  tokens: page(tokens, tokensHeadings),
};
