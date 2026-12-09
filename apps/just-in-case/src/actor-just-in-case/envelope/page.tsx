import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { EnvelopePage } from '../logic/shared/index.ts';
import { Envelope, EnvelopeView } from './actor-envelope/index.ts';

export const EnvelopePageLive = EnvelopePage.build({
  children: {
    envelope: Actor.child(Envelope, {
      key: ({ props }) => props.params.link,
      input: ({ props }) => ({ link: props.params.link }),
    }),
  },
});

export const EnvelopePageView = View.make(EnvelopePageLive, ({ children }) => (
  <EnvelopeView instance={children.envelope} />
));
