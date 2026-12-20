export type PaletteKey = 'down' | 'up' | 'choose' | 'open' | 'back';

export const paletteKeyOf = (
  press: {
    readonly key: string;
    readonly ctrlKey: boolean;
    readonly metaKey: boolean;
    readonly altKey: boolean;
  },
  empty: boolean,
): PaletteKey | null => {
  const control = press.ctrlKey && !press.metaKey && !press.altKey;
  if (press.key === 'ArrowDown' || (control && press.key === 'n'))
    return 'down';
  if (press.key === 'ArrowUp' || (control && press.key === 'p')) return 'up';
  if (press.key === 'Enter')
    return press.metaKey || press.ctrlKey ? 'open' : 'choose';
  if (press.key === 'Backspace' && empty) return 'back';
  return null;
};

export const optionId = (list: string, key: string) =>
  `${list}-${encodeURIComponent(key)}`;
