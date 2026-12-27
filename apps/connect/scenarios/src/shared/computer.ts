import type { Started } from '@kestack/workbench/scenario';

const timesSaid = async (computer: Started, words: RegExp) =>
  [...(await computer.log()).matchAll(words)].length;

export const connectStarts = (computer: Started) =>
  timesSaid(computer, /Connect: Running/g);
