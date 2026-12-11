export const clock = (at: number) =>
  `${new Date(at).toISOString().slice(11, 23)} UTC`;
