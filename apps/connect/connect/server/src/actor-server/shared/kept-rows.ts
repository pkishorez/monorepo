interface KeptRows<Row> {
  readonly keeping: Readonly<
    Record<string, { readonly turn: number; readonly before: Row | null }>
  >;
  readonly refused: Readonly<Record<string, string>>;
  readonly turn: number;
}

const without = <A>(all: Readonly<Record<string, A>>, id: string) => {
  const { [id]: _, ...others } = all;
  return others;
};

export const keepRow = <Row>(
  { keeping, refused, turn }: KeptRows<Row>,
  id: string,
  before: Row | null,
): KeptRows<Row> => ({
  turn: turn + 1,
  refused: without(refused, id),
  keeping: {
    ...keeping,
    [id]: { turn: turn + 1, before: (keeping[id] ?? { before }).before },
  },
});

export const settled = <Row>({ keeping }: KeptRows<Row>, id: string) =>
  without(keeping, id);

export const refusedFor = <Row>(
  { refused }: KeptRows<Row>,
  id: string,
  why: string,
) => ({ ...refused, [id]: why });

export const keepKey = (id: string, { turn }: { readonly turn: number }) =>
  `${id}#${turn}`;

export const toKeep = <Row>({ keeping }: KeptRows<Row>) =>
  Object.entries(keeping).map(([id, kept]) => keepKey(id, kept));
