import { signIn, watchSignIn, watchTodos } from './effects.ts';
import { CliShape } from './shape.ts';

export const Cli = CliShape.build({
  init: () => ({ state: { _tag: 'SigningIn' } }),
  states: {
    SigningIn: {
      workers: { signIn: { run: signIn } },
      on: {
        SignedInAs: ({ email }) => ({
          state: { _tag: 'Live', email, todos: null },
        }),
        SignInFailed: ({ why }) => ({ state: { _tag: 'SignedOut', why } }),
      },
    },
    Live: {
      workers: {
        watchSignIn: { run: watchSignIn },
        watchTodos: { run: watchTodos },
      },
      on: {
        TodosSeen: ({ todos }, { state }) => ({ state: { ...state, todos } }),
        SignInEnded: (_, { state: { email } }) => ({
          state: {
            _tag: 'SignedOut',
            why: `${email} is not signed in here any more`,
          },
        }),
      },
    },
    SignedOut: {},
  },
});
