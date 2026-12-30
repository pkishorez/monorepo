import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { FakeNow } from '../../../../../server/rpc/session/contract/index.ts';
import { KabukiSession } from '../../../../../services/kabuki-session/contract/index.ts';
import { Speed } from '../../../../shared/index.ts';
import { Mark } from '../../shared/index.ts';

export const FakeModeShape = Actor.define('FakeMode', {
  description:
    'What only an app on fakes has: its Moves and Scenes to play, and its Fakes',
  requires: [KabukiSession],
  props: { isCard: Schema.Boolean, speed: Speed },
  model: { fakes: Schema.NullOr(Schema.Array(FakeNow)) },
  message: {
    Heard: { fakes: Schema.Array(FakeNow) },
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
