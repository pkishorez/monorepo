import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { OpenTunnel } from '../../shared/index.js';

export const Answer = Schema.Union([
  Schema.TaggedStruct('Open', { tunnel: OpenTunnel }),
  Schema.TaggedStruct('Closed', { problem: Schema.String }),
]);

export const TunnelShape = Actor.define('Tunnel', {
  description:
    'The one tunnel to DevTools: open from when it is asked for until it is closed, goes unused or breaks',
  input: { devtools: Schema.String },
  model: { devtools: Schema.String, problem: Schema.NullOr(Schema.String) },
  state: { Closed: {}, Opening: {}, Open: { tunnel: OpenTunnel } },
  message: {
    OpenAsked: {},
    CloseAsked: {},
    Opened: { tunnel: OpenTunnel },
    Ended: {
      problem: Schema.NullOr(
        Schema.String.annotate({ examples: ['cloudflared stopped.'] }),
      ),
    },
  },
  operations: {
    open: { args: {}, result: Answer },
    close: { args: {}, result: Schema.Void },
  },
});
