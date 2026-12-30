import * as THREE from 'three';
import type { Block, Built, Workshop } from './block.ts';
import { panel, PANEL_DEEP } from './parts/panel.ts';

const SHARP = 2;

const makeElement = (
  html: string,
  width: number,
  height: number,
): HTMLElement => {
  const element = document.createElement('div');
  element.setAttribute('drawable', '');
  Object.assign(element.style, {
    width: `${width}px`,
    height: `${height}px`,
    zoom: String(SHARP),
    overflow: 'hidden',
    position: 'absolute',
    inset: '0 auto auto 0',
  });
  element.innerHTML = html;
  return element;
};

const holdAnimations = (element: HTMLElement, t: number) => {
  for (const animation of element.getAnimations({ subtree: true })) {
    animation.pause();
    animation.currentTime = t * 1000;
  }
};

interface DrawableCanvas extends HTMLCanvasElement {
  readonly requestPaint: () => void;
  readonly getElementImageDefaultSize: (element: Element) => {
    readonly width: number;
    readonly height: number;
  };
}
interface ElementGl extends WebGL2RenderingContext {
  readonly texElementSubImage2D: (
    target: number,
    level: number,
    x: number,
    y: number,
    element: Element,
  ) => void;
}

const trackElement = (renderer: THREE.WebGLRenderer, element: HTMLElement) => {
  const canvas = renderer.domElement as DrawableCanvas;
  const gl = renderer.getContext() as ElementGl;
  const texture = gl.createTexture();
  const upload = () => {
    const size = canvas.getElementImageDefaultSize(element);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA8,
      Math.ceil(size.width),
      Math.ceil(size.height),
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      null,
    );
    gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, element);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      gl.LINEAR_MIPMAP_LINEAR,
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    renderer.resetState();
  };
  canvas.addEventListener('paint', upload);
  return {
    map: new THREE.ExternalTexture(texture),
    painted: () =>
      new Promise<void>((resolve) => {
        canvas.addEventListener('paint', () => resolve(), { once: true });
        canvas.requestPaint();
      }),
    dispose: () => {
      canvas.removeEventListener('paint', upload);
      gl.deleteTexture(texture);
    },
  };
};

const turnOver = (shape: THREE.BufferGeometry) => {
  const uv = shape.getAttribute('uv');
  for (let i = 0; i < uv.count; i += 1) uv.setY(i, 1 - uv.getY(i));
};

export const page = ({
  html,
  width = 800,
  height = 500,
  wide = 6,
  sound,
  frame,
}: {
  readonly html: string;
  readonly width?: number;
  readonly height?: number;
  readonly wide?: number;
  readonly sound?: string;
  readonly frame?: (element: HTMLElement, t: number) => void;
}): Block => {
  const tall = (wide * height) / width;
  const edge = 0.12;
  const build = ({ solid, print, gl }: Workshop): Built => {
    const element = makeElement(html, width, height);
    gl.domElement.setAttribute('content', 'drawable');
    gl.domElement.append(element);
    const { map, painted, dispose } = trackElement(gl, element);
    const object = new THREE.Group();
    const body = solid(panel(wide + edge * 2, tall + edge * 2), {
      colour: 'frame',
    });
    const face = print(new THREE.PlaneGeometry(wide, tall), {
      as: 'page',
      map,
    });
    turnOver(face.geometry);
    face.position.set(0, tall / 2 + edge, PANEL_DEEP / 2 + 0.004);
    object.add(body, face);
    return {
      object,
      frame: (t) => {
        frame?.(element, t);
        holdAnimations(element, t);
      },
      settle: painted,
      dispose: () => {
        dispose();
        element.remove();
      },
    };
  };
  return {
    what: 'page',
    size: [wide + edge * 2, tall + edge * 2, PANEL_DEEP],
    soft: 0.02,
    sound,
    needs: ['html-in-canvas'],
    build,
  };
};

export const hasHtmlInCanvas = () =>
  typeof WebGL2RenderingContext !== 'undefined' &&
  'texElementSubImage2D' in WebGL2RenderingContext.prototype;
