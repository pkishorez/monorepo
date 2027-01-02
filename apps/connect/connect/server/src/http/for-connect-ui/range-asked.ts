export interface RangeAsked {
  readonly at: number;
  readonly bytes: number;
}

export const rangeAsked = (
  header: string | undefined,
  size: number,
): RangeAsked | 'all' | 'outside' => {
  const [, from = '', to = ''] =
    /^bytes=\s*(\d*)\s*-\s*(\d*)\s*$/i.exec(header?.trim() ?? '') ?? [];
  if (from === '' && to === '') return 'all';
  if (from === '') {
    const last = Math.min(Number(to), size);
    return last === 0 ? 'outside' : { at: size - last, bytes: last };
  }
  const at = Number(from);
  const end = to === '' ? size - 1 : Math.min(Number(to), size - 1);
  if (to !== '' && Number(to) < at) return 'all';
  return at >= size ? 'outside' : { at, bytes: end - at + 1 };
};
