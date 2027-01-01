import type { ComponentType } from 'react';

export interface Article {
  readonly title: string;
  readonly says: string;
  readonly minutes: number;
  readonly install: string;
  readonly Scene: ComponentType;
  readonly Story: ComponentType;
}
