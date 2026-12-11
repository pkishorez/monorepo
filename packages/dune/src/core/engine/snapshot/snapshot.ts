import type { Api } from './detect.ts';

type CurrentGl = WebGL2RenderingContext & {
  texElementSubImage2D(
    target: number,
    level: number,
    x: number,
    y: number,
    element: Element,
    options: { width: number; height: number },
  ): void;
};

type LegacyGl = WebGL2RenderingContext & {
  texElementImage2D(
    target: number,
    internalformat: number,
    element: Element,
  ): void;
};

export const allocate = (
  gl: WebGL2RenderingContext,
  api: Api,
  width: number,
  height: number,
): void => {
  if (api !== 'current') return;
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA8,
    width,
    height,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    null,
  );
};

export const upload = (
  gl: WebGL2RenderingContext,
  api: Api,
  element: Element,
  width: number,
  height: number,
): void => {
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  try {
    copy(gl, api, element, width, height);
  } finally {
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  }
};

const copy = (
  gl: WebGL2RenderingContext,
  api: Api,
  element: Element,
  width: number,
  height: number,
): void => {
  if (api === 'current')
    (gl as CurrentGl).texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, element, {
      width,
      height,
    });
  else if (api === 'legacy')
    (gl as LegacyGl).texElementImage2D(gl.TEXTURE_2D, gl.RGBA8, element);
};
