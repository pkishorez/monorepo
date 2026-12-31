import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  FakeNow,
  ListedFlows,
} from '../../../../../server/rpc/session/contract/index.ts';
import { KabukiSession } from '../../../../../services/kabuki-session/contract/index.ts';
import { Speed } from '../../../../shared/index.ts';
import { Mark } from '../../shared/index.ts';

export const FakeModeShape = Actor.define('FakeMode', {
  description:
    'What only an app on fakes has: its Flows, Moves and Scenes to play, and its Fakes',
  requires: [KabukiSession],
  props: { isCard: Schema.Boolean, speed: Speed },
  model: {
    fakes: Schema.NullOr(Schema.Array(FakeNow)),
    flows: ListedFlows,
    shows: Schema.Literals(['Flows', 'Scenes']),
  },
  message: {
    Heard: { fakes: Schema.Array(FakeNow) },
    FlowsListed: { flows: ListedFlows },
    Turned: Schema.Struct({
      to: Schema.Literals(['Flows', 'Scenes']),
    }).annotate({
      title: 'Show Flows or Scenes',
      description:
        'Shows the flows to play, or the Scenes and Moves of what has no flows yet',
    }),
    Widened: {},
    Acted: {},
    Failed: {},
    Marked: { mark: Mark },
    SpeedPicked: { speed: Speed },
  },
  emits: {
    Found: {},
    Widened: {},
    Acted: {},
    Failed: {},
    Marked: { mark: Mark },
    SpeedPicked: { speed: Speed },
  },
});
