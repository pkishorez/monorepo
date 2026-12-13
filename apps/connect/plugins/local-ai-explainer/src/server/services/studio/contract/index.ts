import { Context, type Effect } from 'effect';
import type { Edit, CatalogItem } from '../../../../actions.ts';
export class Studio extends Context.Service<
  Studio,
  {
    readonly setup: Effect.Effect<void>;
    readonly next: Effect.Effect<string>;
    readonly work: (id: string) => Effect.Effect<void>;
    readonly edit: (change: Edit) => Effect.Effect<CatalogItem | null>;
  }
>()('Explainer/Studio') {}
