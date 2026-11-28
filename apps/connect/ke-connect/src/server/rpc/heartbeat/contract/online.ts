export const ONLINE_WITHIN = 45_000;

export const isOnline = (seen: { readonly lastSeen: number }, at: number) =>
  at - seen.lastSeen < ONLINE_WITHIN;
