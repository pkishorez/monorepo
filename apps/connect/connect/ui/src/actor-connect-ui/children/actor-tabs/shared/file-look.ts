const UNITS = ['KB', 'MB', 'GB'] as const;

export const sizeLine = (bytes: number) => {
  let size = bytes / 1000;
  let unit = 0;
  while (size >= 999.5 && unit < UNITS.length - 1) {
    size /= 1000;
    unit += 1;
  }
  const isSmall = size < 10 && unit > 0;
  return `${isSmall ? size.toFixed(1) : Math.max(1, Math.round(size))} ${UNITS[unit]}`;
};

const ENDING = /\.([a-z0-9]{1,5})$/i;

export const fileLine = ({
  name,
  bytes,
}: {
  readonly name: string;
  readonly bytes: number;
}) => {
  const kind = ENDING.exec(name)?.[1]?.toUpperCase();
  return kind === undefined ? sizeLine(bytes) : `${kind} · ${sizeLine(bytes)}`;
};

const SHOWN = /^image\/(png|jpeg|gif|webp|avif)$/;

export const isPicture = ({ mediaType }: { readonly mediaType: string }) =>
  SHOWN.test(mediaType);
