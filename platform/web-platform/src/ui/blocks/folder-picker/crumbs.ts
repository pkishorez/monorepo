export const crumbs = ({
  top,
  path,
  home,
}: {
  readonly top: string;
  readonly path: string | null;
  readonly home: string | null;
}) => {
  if (path === null) return [];
  const isInHome =
    home !== null && (path === home || path.startsWith(`${home}/`));
  const from = isInHome ? home : '';
  const names = path
    .slice(from.length)
    .split('/')
    .filter((name) => name !== '');
  return [
    { label: top, path: '/' },
    ...(isInHome ? [{ label: 'Home', path: home }] : []),
    ...names.map((label, at) => ({
      label,
      path: `${from}/${names.slice(0, at + 1).join('/')}`,
    })),
  ];
};

const FIRST = 1;
const LAST = 2;

export const shortCrumbs = <Crumb>(all: ReadonlyArray<Crumb>) => {
  const gap = all.at(-LAST - 1);
  const isShort = all.length <= FIRST + LAST + 1;
  return isShort || gap === undefined
    ? all.map((crumb) => ({ ...crumb, isGap: false }))
    : [
        ...all.slice(0, FIRST).map((crumb) => ({ ...crumb, isGap: false })),
        { ...gap, isGap: true },
        ...all.slice(-LAST).map((crumb) => ({ ...crumb, isGap: false })),
      ];
};
