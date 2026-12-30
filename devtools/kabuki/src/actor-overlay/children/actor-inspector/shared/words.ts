const LAST_UI = /(?<=.)Ui$/;
const WORD = /[A-Z]?[a-z0-9]+|[A-Z]+(?![a-z])/g;

export const wordsIn = (name: string): string => {
  const words = (name.match(WORD) ?? [name]).map((word) => word.toLowerCase());
  const text = words.join(' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export const sentenceOf = (name: string): string =>
  wordsIn(name.replace(LAST_UI, ''));
