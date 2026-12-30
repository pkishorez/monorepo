import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';

const Item = Schema.Struct({ name: Schema.String, done: Schema.Boolean });

const ITEMS = [
  'Milk and eggs',
  'Call the bank',
  'Book the train',
  'Water the plants',
  'Return the books',
].map((name) => ({ name, done: false }));

export const GesturesPage = Actor.define('Gestures', {
  model: { items: Schema.Array(Item), isListOpen: Schema.Boolean },
  message: {
    ListToggled: Schema.Struct({ isOpen: Schema.Boolean }).annotate({
      title: 'Open or close the list',
      description:
        'Open the sample list as a screen over the page, or go back from it.',
    }),
    ItemMarked: Schema.Struct({
      name: Schema.String,
      done: Schema.Boolean,
    }).annotate({
      title: 'Mark an item',
      description: 'Mark one of the sample items done, or not done.',
    }),
    ItemRemoved: Schema.Struct({ name: Schema.String }).annotate({
      title: 'Remove an item',
      description: 'Take one of the sample items out of the list.',
    }),
    ItemsRestored: Schema.Struct({}).annotate({
      title: 'Put the items back',
      description: 'Bring back every sample item, none of them done.',
    }),
  },
});

export const GesturesLive = GesturesPage.build({
  init: () => ({ model: { items: ITEMS, isListOpen: false } }),
  on: {
    ListToggled: ({ isOpen }) => ({ model: { isListOpen: isOpen } }),
    ItemMarked: ({ name, done }, { model }) => ({
      model: {
        items: model.items.map((item) =>
          item.name === name ? { ...item, done } : item,
        ),
      },
    }),
    ItemRemoved: ({ name }, { model }) => ({
      model: { items: model.items.filter((item) => item.name !== name) },
    }),
    ItemsRestored: () => ({ model: { items: ITEMS } }),
  },
});
