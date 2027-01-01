import type { MarkId } from '@kestack/brand';

export interface Package {
  readonly name: MarkId;
  readonly about: string;
}

interface Group {
  readonly name: string;
  readonly packages: readonly Package[];
}

export const GROUPS: readonly Group[] = [
  {
    name: 'Foundation',
    packages: [
      {
        name: 'std-toolkit',
        about: 'Looks after your app’s data, in the database you choose.',
      },
      {
        name: 'replica-toolkit',
        about: 'Keeps a copy of your data in the browser, always up to date.',
      },
      {
        name: 'rpc-toolkit',
        about: 'Lets your browser and your server talk in types both agree on.',
      },
      {
        name: 'auth-toolkit',
        about: 'Signs people in to all your apps, with one service.',
      },
      {
        name: 'ai-toolkit',
        about: 'Runs coding agents from your own code.',
      },
      {
        name: 'kabuki',
        about: 'Builds an app from small parts, each with its own state.',
      },
      {
        name: 'use-gesture',
        about: 'Swipes and drags for React, made for touch.',
      },
      {
        name: 'use-effect-ts',
        about: 'Runs Effect programs inside React components.',
      },
    ],
  },
  {
    name: 'Platform',
    packages: [
      {
        name: 'web-platform',
        about: 'The screens and the setup every app here starts with.',
      },
    ],
  },
  {
    name: 'DevTools',
    packages: [
      {
        name: 'devtools',
        about: 'Shows and controls your apps while you build them.',
      },
    ],
  },
];

export const PACKAGES = GROUPS.flatMap(({ packages }) => packages);
