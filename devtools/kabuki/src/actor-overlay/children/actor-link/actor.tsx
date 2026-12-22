import { View } from '@kestack/kabuki/react';
import { dialAt, hearLink, rename, retry, takeOver } from './effects.ts';
import { LinkShape } from './shape.ts';
import { Body } from './view/index.ts';

export const Link = LinkShape.build({
  init: () => ({
    model: {
      link: {
        status: 'Off',
        name: null,
        devtools: null,
        url: null,
        reason: null,
      },
      problem: null,
    },
  }),
  on: {
    Heard: ({ link }) => ({ model: { link, problem: null } }),
    Failed: ({ problem }) => ({ model: { problem } }),
    TookOver: () => ({ command: takeOver() }),
    Renamed: () => ({ command: rename() }),
    Retried: () => ({ command: retry() }),
    Moved: ({ url, token }) => ({
      command: dialAt({
        ...(url === undefined ? {} : { url }),
        ...(token === undefined ? {} : { token }),
      }),
    }),
  },
  workers: {
    link: { while: ({ props }) => props.awake, run: hearLink },
  },
});

export const LinkView = View.make(Link, (self) => <Body {...self} />);
