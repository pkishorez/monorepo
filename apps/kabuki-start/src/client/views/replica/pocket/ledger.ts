import { createContext } from 'react';

export interface Writes {
  readonly addWallet: (name: string) => void;
  readonly change: (wallet: string, cents: number) => void;
  readonly move: (from: string, to: string, cents: number) => void;
  readonly remove: (entry: string) => void;
  readonly elsewhere: (wallet: string) => void;
}

export interface Ledger {
  readonly writes: Writes | null;
  readonly refusedAt: (at: string) => string | null;
  readonly nameOf: (wallet: string) => string;
  readonly watching: ReadonlyArray<string>;
  readonly watch: (wallet: string) => void;
}

export const LedgerContext = createContext<Ledger>({
  writes: null,
  refusedAt: () => null,
  nameOf: () => 'a wallet',
  watching: [],
  watch: () => {},
});

export const newId = () =>
  `${Date.now().toString(36).padStart(9, '0')}${Math.random().toString(36).slice(2, 8)}`;

const dollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

export const money = (cents: number) => dollars.format(cents / 100);

export const signed = (cents: number) =>
  `${cents < 0 ? '−' : '+'}${money(Math.abs(cents))}`;
