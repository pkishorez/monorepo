import { Schema } from 'effect';
import { Thing } from '@kestack/connect-contracts/connect-ui/for-app-ui';

export const AssistantPlace = Schema.TaggedStruct('Assistant', {
  computerId: Schema.NullOr(Schema.String),
  chatId: Schema.NullOr(Schema.String),
});

export const Place = Schema.Union([
  Schema.TaggedStruct('Computers', {}),
  Schema.TaggedStruct('Settings', {}),
  Schema.TaggedStruct('Computer', {
    computerId: Schema.String,
    agent: Schema.NullOr(Schema.String),
  }),
  AssistantPlace,
  Schema.TaggedStruct('OpenApp', {
    app: Schema.String,
    thing: Schema.NullOr(Thing),
  }),
]).annotate({
  examples: [
    { _tag: 'Computers' },
    { _tag: 'Settings' },
    { _tag: 'Computer', computerId: 'ada-macbook', agent: null },
    { _tag: 'Computer', computerId: 'ada-macbook', agent: 'claude' },
    { _tag: 'Assistant', computerId: null, chatId: null },
    { _tag: 'Assistant', computerId: 'ada-macbook', chatId: 'a-chat' },
    { _tag: 'OpenApp', app: 'todos', thing: null },
    {
      _tag: 'OpenApp',
      app: 'todos',
      thing: { collection: 'Todos', id: 'milk', computerId: 'ada-macbook' },
    },
  ],
});

export type Place = typeof Place.Type;

export const Went = Schema.Struct({ to: Place }).annotate({
  title: 'Go to',
  description:
    'Shows the Computers page, one Computer or one of its agents, Connect’s own settings, the Assistant on a Computer or one of its chats, or an App, perhaps on one thing of it that a chat showed.',
});

export const backKey = (at: Place) =>
  JSON.stringify(at._tag === 'OpenApp' ? at.app : at);

export const placeAbove = (
  at: Place,
  assistant: typeof AssistantPlace.Type,
): Place => {
  if (at._tag === 'OpenApp' && at.thing !== null) return assistant;
  if (at._tag === 'Computer' && at.agent !== null)
    return { ...at, agent: null };
  if (at._tag === 'Assistant' && at.chatId !== null)
    return { ...at, chatId: null };
  return { _tag: 'Computers' };
};
