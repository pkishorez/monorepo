import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  AgentSeen,
  FoldersThere,
} from '../../../../../../../../../replica/index.ts';

const { kind: Kind } = AgentSeen.fields;

const Chosen = {
  folder: Schema.String.annotate({ examples: ['/Users/ada/.claude-work'] }),
  kind: Kind,
};

export const ChooseHomeShape = Actor.define('ChooseHome', {
  description:
    'The folders of one Computer, those Claude or Codex is signed in with first, to choose an agent’s home folder',
  requires: Replica.requires(FoldersThere),
  props: {
    computer: Schema.String,
    reach: Schema.NullOr(
      Schema.Struct({ address: Schema.String, key: Schema.String }),
    ),
    taken: Schema.Array(Schema.String),
    kind: Schema.NullOr(Kind),
  },
  data: { folders: FoldersThere.data },
  model: { path: Schema.NullOr(Schema.String) },
  message: {
    FolderEntered: Schema.Struct({
      path: Schema.String.annotate({ examples: ['/Users/ada/accounts'] }),
    }).annotate({
      title: 'Go to a folder',
      description: 'Shows the folders in a folder, by its whole path.',
    }),
    HomePicked: Schema.Struct(Chosen).annotate({
      title: 'Choose this folder',
      description: 'Uses a folder Claude or Codex is signed in with.',
    }),
  },
  emits: { Chosen },
});
