export interface Home {
  readonly name: string;
  readonly folder: string;
  readonly x: number;
  readonly z: number;
  readonly tall: number;
}

export const HOMES: readonly Home[] = [
  {
    name: 'Todos',
    folder: 'apps/connect/apps/todos',
    x: -22,
    z: 8,
    tall: 3.8,
  },
  {
    name: 'Library',
    folder: 'apps/connect/apps/library',
    x: -22,
    z: -8,
    tall: 5,
  },
  {
    name: 'Connect',
    folder: 'apps/connect',
    x: -22,
    z: -22,
    tall: 6,
  },
  {
    name: 'Hybrid',
    folder: 'apps/hybrid',
    x: 8,
    z: -38,
    tall: 6.4,
  },
  {
    name: 'Docs',
    folder: 'apps/docs',
    x: -8,
    z: 22,
    tall: 3.6,
  },
  {
    name: 'Slides',
    folder: 'apps/slides',
    x: 22,
    z: -8,
    tall: 5,
  },
  {
    name: 'Auth',
    folder: 'apps/auth',
    x: 22,
    z: 8,
    tall: 4.2,
  },
];

export const RIDGE = 2;
