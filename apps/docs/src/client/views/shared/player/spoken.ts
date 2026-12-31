export const spoken = (text: string) =>
  text
    .split('*')
    .map((part, i) => ({ text: part, isTerm: i % 2 === 1 }))
    .filter(({ text: part }) => part !== '');
