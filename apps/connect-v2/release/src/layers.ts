export const CLOUD = 'cloud';

export const CONNECT = 'connect';

export const layerAbove = (name: string): string | undefined =>
  name === CLOUD ? undefined : name === CONNECT ? CLOUD : CONNECT;
