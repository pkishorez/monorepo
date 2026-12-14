import { Context } from 'effect';
import type { Effect, Stream } from 'effect';
import type { Usage } from '../../../shared/index.js';

export class Here extends Context.Service<Here, HereService>()(
  'Page/service/Here',
) {}

export type UiUpdate =
  | 'offline'
  | 'unknown'
  | 'current'
  | 'updating'
  | 'stuck'
  | 'reloaded';

export interface Loaded {
  readonly version: string | null;
  readonly update: UiUpdate | null;
}

export type Device = 'phone' | 'device';

export interface ChatAsked {
  readonly computer: string;
  readonly chat: string;
}

export interface HereService {
  readonly device: Device;
  readonly aboutAsked: Effect.Effect<boolean>;
  readonly chatAsked: Effect.Effect<ChatAsked | null>;
  readonly loaded: Stream.Stream<Loaded>;
  readonly usage: Effect.Effect<Usage>;
  readonly persisted: Effect.Effect<boolean | null>;
  readonly persist: Effect.Effect<boolean>;
  readonly clear: Effect.Effect<void>;
}
