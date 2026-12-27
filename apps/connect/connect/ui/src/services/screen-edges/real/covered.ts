import type { SafeArea } from '../contract/index.ts';

interface Box {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export const covered = (
  edges: SafeArea,
  box: Box,
  screen: { readonly width: number; readonly height: number },
): SafeArea => ({
  top: Math.max(0, edges.top - box.top),
  right: Math.max(0, edges.right - (screen.width - box.right)),
  bottom: Math.max(0, edges.bottom - (screen.height - box.bottom)),
  left: Math.max(0, edges.left - box.left),
});
