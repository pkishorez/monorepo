import { Schema } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import { DeviceSignIn } from '@kestack/auth-toolkit/client/device';
import { Actor } from '@kestack/kabuki';
import { TodosClient } from '../../todos/client/index.ts';
import { Todo } from '../../todos/contract/index.ts';

const WHY = Schema.String.annotate({ examples: ['The sign-in was denied'] });

export const CliShape = Actor.define('Cli', {
  description:
    'Our own CLI on the Todos API: signs in with a code, then follows the todos until it is signed out',
  requires: [Accounts, DeviceSignIn, TodosClient],
  state: {
    SigningIn: {},
    Live: {
      email: Schema.String,
      todos: Schema.NullOr(Schema.Array(Todo)),
    },
    SignedOut: { why: Schema.String },
  },
  message: {
    SignedInAs: {
      email: Schema.String.annotate({ examples: ['ada@kestack.test'] }),
    },
    SignInFailed: { why: WHY },
    TodosSeen: { todos: Schema.Array(Todo) },
    SignInEnded: {},
  },
});
