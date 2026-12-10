import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Computer, People, Plugin } from '../../../../logic/shared/index.ts';

export const Section = Schema.Literals(['apps', 'mcp', 'account']);
export type Section = typeof Section.Type;

export const SettingsShape = Actor.define('Settings', {
  description:
    'Settings of one Account: its apps and which Computers run each, its MCP Tokens, and the Account itself',
  input: Schema.Struct({ account: Schema.String }),
  props: {
    ...People,
    computers: Schema.Array(Computer),
    plugins: Schema.Array(Plugin),
  },
  model: {
    account: Schema.String,
    section: Section,
    mcpShown: Schema.Boolean,
  },
  message: {
    SectionChosen: Schema.Struct({ section: Section }).annotate({
      description: 'Show one part of Settings: apps, mcp or account',
    }),
    AccountChosen: Schema.Struct({ id: Schema.String }).annotate({
      description:
        'Make another Account signed in on this browser the active one, by its id from props.others',
    }),
    GoogleChosen: Schema.Struct({}).annotate({
      description: 'Add another Account, leaving for Google’s own page',
    }),
    SignOutChosen: Schema.Struct({}).annotate({
      description: 'Sign this Account out of this browser',
    }),
    SignOutAllChosen: Schema.Struct({}).annotate({
      description: 'Sign every Account out of this browser',
    }),
  },
  emits: {
    AccountChosen: { id: Schema.String },
    GoogleChosen: {},
    SignOutChosen: {},
    SignOutAllChosen: {},
  },
});
