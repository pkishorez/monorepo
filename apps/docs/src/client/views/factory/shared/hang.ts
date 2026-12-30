import * as THREE from 'three';

export interface View {
  readonly across: number;
  readonly up: number;
  readonly far: number;
  readonly turn: number;
}

export type Place = (view: View) => {
  readonly x: number;
  readonly y: number;
  readonly back: number;
  readonly size: number;
};

const way = new THREE.Vector3();

export const viewOf = (eye: THREE.PerspectiveCamera): View => {
  const up = Math.tan(THREE.MathUtils.degToRad(eye.fov) / 2);
  eye.getWorldDirection(way);
  return {
    up,
    across: up * eye.aspect,
    far: eye.position.length(),
    turn: Math.atan2(-way.x, -way.z),
  };
};

export const hang = (object: THREE.Object3D, at: Place) => {
  const spot = new THREE.Matrix4();
  object.traverse((part) => {
    part.frustumCulled = false;
    part.onBeforeRender = (_, __, eye) => {
      if (!(eye instanceof THREE.PerspectiveCamera)) return;
      const view = viewOf(eye);
      const { x, y, back, size } = at(view);
      const deep = back * view.far;
      const big = size * view.up * deep;
      spot
        .makeScale(big, big, big)
        .setPosition(x * view.across * deep, y * view.up * deep, -deep);
      part.matrixWorld.multiplyMatrices(eye.matrixWorld, spot);
    };
  });
};
