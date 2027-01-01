import { Schema } from 'effect';
import { Tool, Toolkit } from 'effect/ai';

export class TunnelRefused extends Schema.TaggedError<TunnelRefused>()(
  'TunnelRefused',
  { message: Schema.String },
) {}

export const TunnelTools = Toolkit.make(
  Tool.make('devtools_tunnel', {
    description:
      'Turns the one tunnel to the whole of DevTools on or off, to use it from anywhere. Anyone with the link can use DevTools and the apps it runs, so turn it on only when the user asks for a tunnel, or a link from outside their Wi-Fi, and off when they ask to stop it. On answers the link, whose key each browser needs once; asked again it answers the same link. It closes by itself 2 hours after a page was last opened through it, and when DevTools stops. Agents can’t reach DevTools through it. Give the user the link alone, and say that whoever has it can use DevTools.',
    parameters: Schema.Struct({ on: Schema.Boolean }),
    success: Schema.String,
    failure: TunnelRefused,
  }),
);
