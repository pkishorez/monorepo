import { Schema } from 'effect';
import { Rpc } from 'effect/rpc';

export const About = Schema.Struct({
  name: Schema.String,
  description: Schema.String,
  revision: Schema.Finite,
  minRevision: Schema.Finite,
});

export const AboutCall = Rpc.make('About', { success: About });

export type About = typeof About.Type;
