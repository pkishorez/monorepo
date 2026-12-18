import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Navigation, Router } from '@kestack/kabuki/routing';
import { routes } from '../routes.js';
import { Worktree, WorktreeView } from './actor-worktree/index.js';

export const WorktreePage = Actor.define('WorktreePage', {
  requires: [Navigation],
  props: { path: Schema.String },
  message: Schema.TaggedUnion({ Picked: { path: Schema.String } }),
}).build({
  children: {
    worktree: Actor.child(Worktree, {
      input: ({ props }) => ({ path: props.path }),
      props: ({ props }) => ({ path: props.path }),
      emits: { Picked: ({ path }) => ({ _tag: 'Picked', path }) },
    }),
  },
  on: {
    Picked: ({ path }, { props }) =>
      path === props.path
        ? {}
        : { command: Router.push(routes.Worktree({ path })) },
  },
});

export const WorktreePageView = View.make(WorktreePage, ({ children }) => (
  <WorktreeView instance={children.worktree} />
));
