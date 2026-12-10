import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Page } from '@kestack/kabuki/routing';
import { Control, ControlView } from './actor-control/index.ts';

export const ControlPage = Page.define({
  path: '/control',
  query: { deck: Schema.optionalKey(Schema.String) },
});

export const ControlPageLive = ControlPage.build({
  children: {
    control: Actor.child(Control, {
      input: ({ props }) => ({ deck: props.query.deck ?? null }),
    }),
  },
});

export const ControlPageView = View.make(ControlPageLive, ({ children }) => (
  <ControlView instance={children.control} />
));
