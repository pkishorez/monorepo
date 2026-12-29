export const gapAround = (element: HTMLElement, dim: HTMLElement): string => {
  const { offsetWidth: width, offsetHeight: height } = element;
  const seen = element.getBoundingClientRect();
  const left = seen.left + (seen.width - width) / 2;
  const top = seen.top + (seen.height - height) / 2;
  const corner = Math.min(
    parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0,
    width / 2,
    height / 2,
  );
  const across = width - corner * 2;
  const down = height - corner * 2;
  const turn = (x: number, y: number) =>
    `a${corner} ${corner} 0 0 1 ${x * corner} ${y * corner}`;
  const shape = [
    `M${left + corner} ${top}h${across}${turn(1, 1)}`,
    `v${down}${turn(-1, 1)}h${-across}${turn(-1, -1)}v${-down}${turn(1, -1)}Z`,
  ].join('');
  return `path(evenodd, "M0 0H${dim.offsetWidth}V${dim.offsetHeight}H0Z${shape}")`;
};
