const LAST_UI = /(?<=.)Ui$/;
const WORD = /[A-Z]?[a-z0-9]+|[A-Z]+(?![a-z])/g;

export const sentenceOf = (name: string): string => {
  const words = (name.replace(LAST_UI, '').match(WORD) ?? [name]).map((word) =>
    word.toLowerCase(),
  );
  const text = words.join(' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};
