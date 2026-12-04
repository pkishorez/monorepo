import type { Line } from './highlight.ts';

/** One line's words: plain text as it is, the rest each in its class. */
export function Words({ line }: { readonly line: Line }) {
  return line.map((word, at) =>
    word.className === '' ? (
      word.text
    ) : (
      <span key={at} className={word.className}>
        {word.text}
      </span>
    ),
  );
}
