import { Schema } from 'effect';
import { Rpc } from 'effect/rpc';

export const About = Schema.Struct({
  name: Schema.String,
  description: Schema.String,
  version: Schema.String,
});

export const AboutCall = Rpc.make('About', { success: About });

export type About = typeof About.Type;
