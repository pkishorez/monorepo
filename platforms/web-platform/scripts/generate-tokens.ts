import { writeFileSync } from 'node:fs';
import { renderTokensCss } from '../src/ui-v2/foundations/tokens/index.ts';

/*
 * Writes UI v2's `tokens.css` from its TypeScript: the token list and the
 * themes. Run by `pnpm generate`, and by `pnpm build` before it packs.
 */

const target = new URL(
  '../src/ui-v2/foundations/tokens/tokens.css',
  import.meta.url,
);

writeFileSync(target, renderTokensCss());
console.log(`Wrote ${target.pathname}`);
