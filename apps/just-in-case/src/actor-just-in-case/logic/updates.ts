import { Router } from '@kestack/kabuki/routing';
import type { UpdatesOf } from '@kestack/kabuki/types';
import { router, type JustInCaseShape } from './shared/index.ts';

export const updates: UpdatesOf<typeof JustInCaseShape> = {
  LinkFollowed: ({ link }) => ({
    command: Router.push(router.Envelope({ link: link.trim() })),
  }),
  PageFollowed: ({ handle }) => ({
    command: Router.push(
      router.Profile({
        handle: `@${handle.trim().replace(/^@/, '').toLowerCase()}`,
      }),
    ),
  }),
};
