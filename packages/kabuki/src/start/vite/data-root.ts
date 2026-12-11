import { DATA } from '../contract/index.ts';

/** Where one build's Static Data is served: `/_kabuki/data/<build>`, under Vite's `base`. */
export const dataRoot = (base: string, build: string) =>
  `${base}${DATA}/${encodeURIComponent(build)}`;
