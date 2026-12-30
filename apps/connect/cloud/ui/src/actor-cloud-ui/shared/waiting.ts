export const waitingLine = ({
  state,
}: {
  readonly state: { readonly _tag: string; readonly isNew?: boolean };
}) => {
  switch (state._tag) {
    case 'Checking':
      return state.isNew === true ? null : 'Opening Connect';
    case 'SigningOut':
      return 'Signing out';
    case 'Clearing':
      return 'Deleting your data from this device';
    default:
      return null;
  }
};
