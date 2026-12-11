export const isPublished = (manifest: unknown): boolean =>
  typeof manifest === 'object' &&
  manifest !== null &&
  (manifest as { private?: unknown }).private !== true;
