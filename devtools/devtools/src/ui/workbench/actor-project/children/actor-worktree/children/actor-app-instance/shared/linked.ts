const LINK = /https?:\/\/[^\s"'<>`)\]}]+/g;

export interface Piece {
  readonly text: string;
  readonly url: string | null;
}

export const linked = (text: string): ReadonlyArray<Piece> => {
  const pieces: Array<Piece> = [];
  let from = 0;
  for (const { 0: found, index } of text.matchAll(LINK)) {
    const url = found.replace(/[.,;:!?]+$/, '');
    if (index > from) pieces.push({ text: text.slice(from, index), url: null });
    pieces.push({ text: url, url });
    from = index + url.length;
  }
  return from < text.length
    ? [...pieces, { text: text.slice(from), url: null }]
    : pieces;
};
