import { Context, type Effect, type Stream } from 'effect';
import type { StatusKind } from '@kestack/connect-plugin';
import type { Browser, CookiesFailed, SetupState } from '../../../../plugin.ts';

export class Setup extends Context.Service<Setup, SetupService>()(
  'Video/server/Setup',
) {}

export interface SetupLine {
  readonly text: string;
  readonly kind: StatusKind;
}

export interface SetupService {
  readonly changes: Stream.Stream<SetupState>;
  readonly current: Effect.Effect<SetupState>;
  readonly ready: Effect.Effect<void>;
  readonly retry: Effect.Effect<void>;
  readonly setCookies: (browser: Browser) => Effect.Effect<void, CookiesFailed>;
  readonly lines: Stream.Stream<SetupLine>;
}
