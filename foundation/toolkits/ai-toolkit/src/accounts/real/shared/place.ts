export const freeHome =
  (folder: string, from: number) =>
  (taken: ReadonlyArray<string>): string => {
    let number = from;
    while (taken.includes(`${folder}-${number}`)) number += 1;
    return `${folder}-${number}`;
  };
