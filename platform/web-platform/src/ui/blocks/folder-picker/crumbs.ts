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
