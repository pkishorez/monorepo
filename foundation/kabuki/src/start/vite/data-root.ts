import { DATA } from '../contract/index.ts';

export const dataRoot = (base: string, build: string) =>
  `${base}${DATA}/${encodeURIComponent(build)}`;
