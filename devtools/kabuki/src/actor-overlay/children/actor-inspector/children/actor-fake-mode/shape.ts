import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  FakeNow,
  ListedFlows,
} from '../../../../../server/rpc/session/contract/index.ts';
import { KabukiSession } from '../../../../../services/kabuki-session/contract/index.ts';
import { Mark } from '../../shared/index.ts';

export const FakeModeShape = Actor.define('FakeMode', {
  description:
    'What only an app on fakes has: its Flows to play, and its Fakes',
  requires: [KabukiSession],
  props: { isCard: Schema.Boolean },
  model: {
    fakes: Schema.NullOr(Schema.Array(FakeNow)),
    flows: ListedFlows,
  },
  message: {
    Heard: { fakes: Schema.Array(FakeNow) },
    FlowsListed: { flows: ListedFlows },
    Widened: {},
    Acted: {},
    Failed: {},
    Marked: { mark: Mark },
  },
  emits: {
    Found: {},
    Widened: {},
    Acted: {},
    Failed: {},
    Marked: { mark: Mark },
  },
});
