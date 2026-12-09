export const urlOf = (link: string) =>
  `${typeof location === 'undefined' ? '' : location.origin}/for/${link}`;
