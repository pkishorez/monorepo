import { Schema } from 'effect';

export const Place = Schema.Union([
  Schema.TaggedStruct('Computers', {}),
  Schema.TaggedStruct('Computer', { computerId: Schema.String }),
  Schema.TaggedStruct('Settings', {}),
  Schema.TaggedStruct('OpenApp', { app: Schema.String }),
]).annotate({
  examples: [
    { _tag: 'Computers' },
    { _tag: 'Computer', computerId: 'ada-macbook' },
    { _tag: 'Settings' },
    { _tag: 'OpenApp', app: 'todos' },
  ],
});

export type Place = typeof Place.Type;

export const Went = Schema.Struct({ to: Place }).annotate({
  title: 'Go to',
  description:
    'Shows the Computers page, one Computer, Connect’s own settings, or an App.',
});
