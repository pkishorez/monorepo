import type { DoorComputer } from './forward.js';

export const NO_STORE = { 'cache-control': 'no-store', vary: 'Cookie, Origin' };

export const problem = (status: number, error: string, why: string) =>
  Response.json({ error, why }, { status, headers: NO_STORE });

export const signedOut = () =>
  problem(401, 'SignedOut', 'Sign in to Connect to reach your Computers.');

export const nameOf = (computer: DoorComputer) =>
  computer.displayName ?? computer.name;
