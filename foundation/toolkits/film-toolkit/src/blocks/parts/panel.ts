import type * as THREE from 'three';
import { slab } from './slab.ts';

export const PANEL_DEEP = 0.22;

export const panel = (wide: number, tall: number): THREE.BufferGeometry =>
  slab([wide, PANEL_DEEP, tall], { corner: 0.3, edge: 0.05 })
    .rotateX(Math.PI / 2)
    .translate(0, tall / 2, -PANEL_DEEP / 2);
