import { Schema } from 'effect';

export const Place = Schema.Union([
  Schema.TaggedStruct('Computers', {}),
  Schema.TaggedStruct('Settings', {}),
  Schema.TaggedStruct('Computer', {
    computerId: Schema.String,
    agent: Schema.NullOr(Schema.String),
  }),
  Schema.TaggedStruct('OpenApp', { app: Schema.String }),
]).annotate({
  examples: [
    { _tag: 'Computers' },
    { _tag: 'Settings' },
    { _tag: 'Computer', computerId: 'ada-macbook', agent: null },
    { _tag: 'Computer', computerId: 'ada-macbook', agent: 'claude' },
    { _tag: 'OpenApp', app: 'todos' },
  ],
});

export type Place = typeof Place.Type;

export const Went = Schema.Struct({ to: Place }).annotate({
  title: 'Go to',
  description:
    'Shows the Computers page, one Computer or one of its agents, Connect’s own settings, or an App.',
});

export const placeAbove = (at: Place): Place =>
  at._tag === 'Computer' && at.agent !== null
    ? { ...at, agent: null }
    : { _tag: 'Computers' };
