type DrawableCanvas = HTMLCanvasElement & {
  requestPaint?(): void;
  updateElementGeometry?(
    element: Element,
    geometry: { canvasTransform: DOMMatrix },
  ): void;
};

export const place = (canvas: HTMLCanvasElement, element: Element): void => {
  (canvas as DrawableCanvas).updateElementGeometry?.(element, {
    canvasTransform: new DOMMatrix(),
  });
};

export const requestPaint = (canvas: HTMLCanvasElement): void => {
  (canvas as DrawableCanvas).requestPaint?.();
};
