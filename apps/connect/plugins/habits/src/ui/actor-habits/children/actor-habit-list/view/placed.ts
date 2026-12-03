const NARROW = 7;

const OLDER_ONLY_WIDE = 'hidden sm:pointer-fine:flex md:flex';

export const placed = (index: number, shown: number) =>
  index < shown - NARROW ? OLDER_ONLY_WIDE : '';
