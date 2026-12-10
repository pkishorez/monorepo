import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Page } from '@kestack/kabuki/routing';
import { Stage, StageView } from './actor-stage/index.ts';

export const StagePage = Page.define({
  path: '/stage',
  query: { deck: Schema.optionalKey(Schema.String) },
});

export const StagePageLive = StagePage.build({
  children: {
    stage: Actor.child(Stage, {
      input: ({ props }) => ({ deck: props.query.deck ?? null }),
    }),
  },
});

export const StagePageView = View.make(StagePageLive, ({ children }) => (
  <StageView instance={children.stage} />
));
