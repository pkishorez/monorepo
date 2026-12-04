import { writeFileSync } from 'node:fs';
import {
  renderDensityCss,
  renderDepthCss,
  renderLayersCss,
  renderMotionCss,
  renderTokensCss,
  renderTypeCss,
} from '../src/ui/foundations/index.ts';

/*
 * Writes the new UI's generated stylesheets from their TypeScript, one per
 * foundation. Run by `pnpm generate`, and by `pnpm build` before it packs.
 */

const FILES = [
  ['tokens/tokens.css', renderTokensCss],
  ['type/type.css', renderTypeCss],
  ['density/density.css', renderDensityCss],
  ['motion/motion.css', renderMotionCss],
  ['layers/layers.css', renderLayersCss],
  ['depth/depth.css', renderDepthCss],
] as const;

for (const [file, render] of FILES) {
  const target = new URL(`../src/ui/foundations/${file}`, import.meta.url);
  writeFileSync(target, render());
  console.log(`Wrote ${target.pathname}`);
}
