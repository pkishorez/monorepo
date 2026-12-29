export const waitingLine = ({
  state,
}: {
  readonly state: { readonly _tag: string };
}) => {
  switch (state._tag) {
    case 'Checking':
      return 'Opening Connect';
    case 'SigningOut':
      return 'Signing out';
    case 'Clearing':
      return 'Deleting your data from this device';
    default:
      return null;
  }
};
