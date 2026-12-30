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
    x: -21,
    z: 3,
    tall: 3.8,
  },
  {
    name: 'Library',
    folder: 'apps/connect/apps/library',
    x: -15.1,
    z: 4,
    tall: 5.2,
  },
  {
    name: 'Connect',
    folder: 'apps/connect',
    x: -14.7,
    z: -7,
    tall: 9.6,
  },
  {
    name: 'Hybrid',
    folder: 'apps/hybrid',
    x: 9.8,
    z: -8,
    tall: 9.6,
  },
  {
    name: 'Docs',
    folder: 'apps/docs',
    x: 15.6,
    z: 4.6,
    tall: 3.8,
  },
  {
    name: 'Slides',
    folder: 'apps/slides',
    x: 15.4,
    z: -4.6,
    tall: 6.6,
  },
  {
    name: 'Auth',
    folder: 'apps/auth',
    x: 20.8,
    z: -3,
    tall: 5.2,
  },
];

export const RIDGE = 2;
