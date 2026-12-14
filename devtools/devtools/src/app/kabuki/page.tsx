import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Navigation, Router } from '@kestack/kabuki/next/routing';
import { routes } from '../routes.js';
import { Kabuki, KabukiView } from './actor-kabuki/index.js';

export const KabukiPage = Actor.define('KabukiPage', {
  requires: [Navigation],
  props: { session: Schema.NullOr(Schema.String) },
  message: Schema.TaggedUnion({
    Picked: { name: Schema.NullOr(Schema.String) },
  }),
}).build({
  children: {
    tool: Actor.child(Kabuki, {
      input: ({ props }) => ({ session: props.session }),
      props: ({ props }) => ({ session: props.session }),
      emits: { Picked: ({ name }) => ({ _tag: 'Picked', name }) },
    }),
  },
  on: {
    Picked: ({ name }, { props }) =>
      name === props.session
        ? {}
        : {
            command: Router.push(
              routes.Kabuki(name === null ? {} : { session: name }),
            ),
          },
  },
});

export const KabukiPageView = View.make(KabukiPage, ({ children }) => (
  <KabukiView instance={children.tool} />
));
