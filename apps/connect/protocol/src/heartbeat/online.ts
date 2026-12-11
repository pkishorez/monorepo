export const HEARTBEAT_EVERY = 300_000;

export const ONLINE_WITHIN = 2 * HEARTBEAT_EVERY + 60_000;

export const isOnline = (seen: { readonly lastSeen: number }, at: number) =>
  at - seen.lastSeen < ONLINE_WITHIN;
