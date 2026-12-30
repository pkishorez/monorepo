import type * as THREE from 'three';
import type { Colour, Hex } from '../theme/index.ts';
import type { Action, When } from '../time/index.ts';

export interface Paint {
  readonly colour?: Colour | Hex | undefined;
  readonly glow?: (t: number) => number;
  readonly rough?: number;
  readonly lamp?: boolean;
  readonly small?: boolean;
  readonly shades?: boolean;
  readonly hazed?: boolean;
  readonly print?: { readonly as: 'ink' | 'page'; readonly map: THREE.Texture };
}

export type Need = 'html-in-canvas';

export interface Workshop {
  readonly solid: (shape: THREE.BufferGeometry, paint?: Paint) => THREE.Mesh;
  readonly many: (
    shape: THREE.BufferGeometry,
    count: number,
    paint?: Paint,
  ) => THREE.InstancedMesh;
  readonly print: (
    shape: THREE.BufferGeometry,
    print: NonNullable<Paint['print']>,
    colour?: Colour | Hex,
  ) => THREE.Mesh;
  readonly fade: (print: THREE.Mesh, seen: number) => void;
  readonly gl: THREE.WebGLRenderer;
}

export interface Built {
  readonly object: THREE.Object3D;
  readonly frame?: (t: number) => void;
  readonly settle?: () => Promise<void>;
  readonly dispose?: () => void;
}

export interface Act {
  readonly startAt: (when: When) => number;
  readonly did: (what: string, start: number, end: number) => Action;
}

export interface Block<Moves = unknown> {
  readonly what: string;
  readonly size: readonly [number, number, number];
  readonly colour?: Colour | Hex | undefined;
  readonly soft: number;
  readonly bounce?: number;
  readonly rolls?: boolean;
  readonly fades?: boolean;
  readonly sound?: string | undefined;
  readonly needs: readonly Need[];
  readonly moves?: (act: Act) => Moves;
  build(workshop: Workshop, moves: Moves): Built;
}
