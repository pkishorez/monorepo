import { platform } from '@kestack/web-platform/plugins';
import { Effect, Schema } from 'effect';

export const SupportShown = Schema.Struct({
  level: Schema.Literals(['ready', 'limited', 'permission', 'unavailable']),
  variant: Schema.String,
  detail: Schema.String,
});
export type SupportShown = typeof SupportShown.Type;

export const runtime = Effect.sync(platform);
