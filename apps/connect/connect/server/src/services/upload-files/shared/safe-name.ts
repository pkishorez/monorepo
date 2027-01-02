const LONGEST_NAME = 200;
const LONGEST_ENDING = 20;

const UNSEEN =
  /[\p{Cc}\u061c\u200e\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069]/gu;

const encoder = new TextEncoder();

const bytesIn = (text: string) => encoder.encode(text).length;

const shortened = (text: string, longest: number) => {
  let short = '';
  let bytes = 0;
  for (const letter of text) {
    bytes += bytesIn(letter);
    if (bytes > longest) break;
    short += letter;
  }
  return short;
};

export const safeName = (name: string) => {
  const plain = name
    .toWellFormed()
    .normalize('NFC')
    .replace(UNSEEN, '')
    .replace(/[/\\]/g, '_')
    .replace(/^[.\s]+/, '')
    .trimEnd();
  if (plain === '') return 'file';
  if (bytesIn(plain) <= LONGEST_NAME) return plain;
  const dot = plain.lastIndexOf('.');
  const ending = dot > 0 ? plain.slice(dot) : '';
  const kept = bytesIn(ending) <= LONGEST_ENDING ? ending : '';
  return `${shortened(plain, LONGEST_NAME - bytesIn(kept))}${kept}`;
};
