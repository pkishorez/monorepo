import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  Computer,
  KnownAgents,
  KnownFavourites,
} from '../../../../../../../../../replica/index.ts';
import { ConnectServer } from '../../../../../../../../../services/connect-server/contract/index.ts';
import { Account, Connections } from '../../../../../../../../shared/index.ts';
import { Setup } from '../../../../shape.ts';

export const ComputerFavouritesShape = Actor.define('ComputerFavourites', {
  description:
    'The Favourites on one Computer, each with what is left of its account, asked anew while they show',
  requires: [ConnectServer, ...Replica.requires(KnownAgents, KnownFavourites)],
  props: {
    account: Account,
    connections: Connections,
    computer: Computer,
    onlyAgent: Schema.NullOr(Schema.String),
    chosen: Schema.NullOr(
      Schema.Struct({
        agentId: Schema.String,
        model: Schema.NullOr(Schema.String),
      }),
    ),
    isOpen: Schema.Boolean,
    isHere: Schema.Boolean,
    isNamed: Schema.Boolean,
  },
  message: {
    SetupPicked: Setup.annotate({
      title: 'Choose a Favourite',
      description:
        'What is sent next goes to this account on this Computer, with this model, thinking and speed.',
    }),
  },
  emits: { Picked: Setup.fields },
  data: { agents: KnownAgents.data, favourites: KnownFavourites.data },
});
