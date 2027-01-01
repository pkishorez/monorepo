import type { ComponentType } from 'react';
import type { LucideIcon } from 'lucide-react';
import type { Colour } from '../colours/index.ts';

export interface Claim {
  readonly title: string;
  readonly says: string;
  readonly colour: Colour;
  readonly Scene: ComponentType;
}

export interface Extra {
  readonly title: string;
  readonly says: string;
  readonly Icon: LucideIcon;
}

export interface Pitch {
  readonly title: string;
  readonly says: string;
  readonly install: string;
  readonly Scene: ComponentType;
  readonly claims: readonly Claim[];
  readonly extras: readonly Extra[];
  readonly goodFor: readonly string[];
  readonly notFor: readonly string[];
}
