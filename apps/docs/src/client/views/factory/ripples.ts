import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const MOST = 4;
const LASTS = 1.9;
const REACHES = 0.7;
const LEAST = 0.62;

const vertexShader = `varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

const fragmentShader = `varying vec2 vUv;
uniform sampler2D uPicture;
uniform float uWide;
uniform vec4 uTaps[${MOST}];
void main() {
  vec2 bend = vec2(0.);
  float shine = 0.;
  for (int i = 0; i < ${MOST}; i++) {
    float age = uTaps[i].z;
    if (age >= 1.) continue;
    vec2 away = (vUv - uTaps[i].xy) * vec2(uWide, 1.);
    float reach = uTaps[i].w;
    float far = length(away) / reach;
    vec2 way = away / max(length(away), .0001);
    float front = (1. - pow(1. - age, 2.2));
    float off = (far - front) / mix(.048, .12, age);
    float ring = exp(-off * off * (off > 0. ? 1.2 : .16));
    float wave = sin(off * 2.4) * ring;
    float much = wave * pow(1. - age, 1.6) * smoothstep(0., .056, far) * reach / ${LEAST};
    bend += way * much;
    shine += dot(way, vec2(-.55, .83)) * much;
  }
  vec3 seen = texture2D(uPicture, vUv - bend * .012 / vec2(uWide, 1.)).rgb;
  gl_FragColor = vec4(seen * (1. + shine * .09) + shine * .034, 1.);
}`;

export const makeRipples = () => {
  const spots = Array.from(
    { length: MOST },
    () => new THREE.Vector4(0, 0, Number.POSITIVE_INFINITY, 1),
  );
  const starts = spots.map(() => Number.NEGATIVE_INFINITY);
  const size = new THREE.Vector2();
  let next = 0;
  let picture = new THREE.FramebufferTexture(1, 1);
  const water = new THREE.ShaderMaterial({
    uniforms: {
      uPicture: { value: picture },
      uWide: { value: 1 },
      uTaps: { value: spots },
    },
    vertexShader,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
  });
  const quad = new FullScreenQuad(water);

  const isMoving = (clock: number) =>
    starts.some((start) => clock - start < LASTS);

  const fit = (gl: THREE.WebGLRenderer) => {
    gl.getDrawingBufferSize(size);
    if (picture.image.width === size.x && picture.image.height === size.y)
      return;
    picture.dispose();
    picture = new THREE.FramebufferTexture(size.x, size.y);
    picture.minFilter = picture.magFilter = THREE.LinearFilter;
    water.uniforms['uPicture']!.value = picture;
    water.uniforms['uWide']!.value = size.x / size.y;
  };

  const paint = (gl: THREE.WebGLRenderer) => {
    fit(gl);
    gl.copyFramebufferToTexture(picture);
    quad.render(gl);
  };

  return {
    isMoving,
    prepare: paint,
    start: (x: number, y: number, clock: number) => {
      const wide = size.x / size.y;
      const far = Math.hypot(Math.max(x, 1 - x) * wide, Math.max(y, 1 - y));
      spots[next]?.set(x, y, 0, Math.max(LEAST, far * REACHES));
      starts[next] = clock;
      next = (next + 1) % MOST;
    },
    draw: (gl: THREE.WebGLRenderer, clock: number) => {
      if (!isMoving(clock)) return;
      spots.forEach((spot, i) => {
        spot.z = (clock - (starts[i] ?? 0)) / LASTS;
      });
      paint(gl);
    },
    dispose: () => {
      picture.dispose();
      water.dispose();
      quad.dispose();
    },
  };
};
