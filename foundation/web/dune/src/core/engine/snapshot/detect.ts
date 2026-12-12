/** Which shape of the HTML-in-Canvas API a browser has, if any. */
export type Api = 'current' | 'legacy' | 'none';

/** Which shape of the HTML-in-Canvas API this browser has, if any. */
export const detect = (): Api => {
  if (typeof WebGL2RenderingContext === 'undefined') return 'none';
  const gl = WebGL2RenderingContext.prototype;
  if ('texElementSubImage2D' in gl) return 'current';
  if ('texElementImage2D' in gl) return 'legacy';
  return 'none';
};

/**
 * The attributes a canvas needs to lay out and draw its child.
 *
 * One for each shape of the API, and each browser reads its own.
 */
export const canvasAttributes: Readonly<Record<string, string>> = {
  layoutsubtree: '',
  content: 'drawable',
};

/** The attribute the drawn child needs under the current API. */
export const drawableAttributes: Readonly<Record<string, string>> = {
  drawable: '',
};
