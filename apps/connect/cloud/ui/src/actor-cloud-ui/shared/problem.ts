export const problem = ({
  why,
  notCleared,
}: {
  readonly why: string | null;
  readonly notCleared: string | null;
}) => {
  if (notCleared !== null)
    return `You are signed out, but some of your data is still on this device: ${notCleared}`;
  return why === null ? null : `Couldn’t sign you in: ${why}`;
};
