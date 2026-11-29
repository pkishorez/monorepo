import { writeFileSync } from 'node:fs';
import {
  renderMotionCss,
  renderTokensCss,
  renderTypeCss,
} from '../src/ui-v2/foundations/index.ts';

/*
 * Writes UI v2's generated stylesheets from their TypeScript, one per
 * foundation. Run by `pnpm generate`, and by `pnpm build` before it packs.
 */

const FILES = [
  ['tokens/tokens.css', renderTokensCss],
  ['type/type.css', renderTypeCss],
  ['motion/motion.css', renderMotionCss],
] as const;

for (const [file, render] of FILES) {
  const target = new URL(`../src/ui-v2/foundations/${file}`, import.meta.url);
  writeFileSync(target, render());
  console.log(`Wrote ${target.pathname}`);
}
