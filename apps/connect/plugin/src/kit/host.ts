import { Context, type Effect } from 'effect';
import type { OwnComputers } from './links.js';

export type Tone = 'info' | 'success' | 'error';

export interface Ask {
  readonly title: string;
  readonly body: string;
  readonly confirm: string;
  readonly destructive?: boolean;
}

export interface ConnectUiHostService extends OwnComputers {
  readonly toast: (text: string, tone?: Tone) => Effect.Effect<void>;
  readonly confirm: (ask: Ask) => Effect.Effect<boolean>;
  readonly copy: (text: string) => Effect.Effect<void>;
  readonly open: (url: string) => Effect.Effect<void>;
}

export class ConnectUiHost extends Context.Service<
  ConnectUiHost,
  ConnectUiHostService
>()('@kestack/connect/ConnectUiHost') {}
