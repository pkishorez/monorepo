type Landed =
  | { readonly _tag: 'Unchecked'; readonly why: string }
  | {
      readonly _tag: 'SignedOut';
      readonly why: string | null;
      readonly notCleared: string | null;
    };

export const problem = (state: Landed) =>
  state._tag === 'SignedOut' && state.notCleared !== null
    ? `You are signed out, but some of your data is still on this device: ${state.notCleared}`
    : state.why;
