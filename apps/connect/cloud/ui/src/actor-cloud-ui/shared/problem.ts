type Landed =
  | { readonly _tag: 'Checking' | 'SigningIn' }
  | { readonly _tag: 'Unchecked'; readonly why: string }
  | {
      readonly _tag: 'SignedOut';
      readonly why: string | null;
      readonly notCleared: string | null;
    };

export const problem = (state: Landed) => {
  switch (state._tag) {
    case 'Checking':
    case 'SigningIn':
      return null;
    case 'Unchecked':
      return state.why;
    case 'SignedOut':
      return state.notCleared === null
        ? state.why
        : `You are signed out, but some of your data is still on this device: ${state.notCleared}`;
  }
};
