import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Opened, OpenedView } from './children/actor-opened/index.ts';
import { Rows } from './children/actor-rows/index.ts';
import {
  computerKeysOf,
  init,
  itemAt,
  LibraryShape,
  openedKeysOf,
  updates,
  whereOfKey,
  workers,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const Library = LibraryShape.build({
  init,
  on: updates,
  workers,
  children: {
    computers: Actor.child(Rows, {
      each: computerKeysOf,
      input: (_, computer) => ({ computer }),
      emits: { Seen: (seen) => ({ ...seen, _tag: 'Seen' }) },
    }),
    opened: Actor.child(Opened, {
      each: openedKeysOf,
      input: (_, key) => whereOfKey(key),
      props: (data, key) => ({
        item: itemAt(data, whereOfKey(key))!,
        noted: data.model.noted,
      }),
      emits: {
        Ended: (_, key) => ({ _tag: 'Ended', ...whereOfKey(key) }),
        NotesClosed: () => ({ _tag: 'NotesClosed' }),
        Watched: ({ watched }, key) => ({
          _tag: 'Watched',
          ...whereOfKey(key),
          watched,
        }),
        WantAsked: ({ want }, key) => ({
          _tag: 'WantPicked',
          ...whereOfKey(key),
          want,
        }),
        TrimAsked: ({ choice }, key) => ({
          _tag: 'TrimAsked',
          ...whereOfKey(key),
          choice,
        }),
        TrimCancelled: (_, key) => ({
          _tag: 'TrimCancelled',
          ...whereOfKey(key),
        }),
        RetryAsked: (_, key) => ({ _tag: 'RetryAsked', ...whereOfKey(key) }),
      },
    }),
  },
});

export const LibraryView = View.make(Library, (self) => (
  <Body
    {...self}
    opened={self.children.opened.map((instance) => (
      <OpenedView key={instance.key} instance={instance} />
    ))}
  />
));
