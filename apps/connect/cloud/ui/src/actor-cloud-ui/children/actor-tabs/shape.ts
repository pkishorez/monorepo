import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import { KnownComputers, KnownReleases } from '../../../replica/index.ts';
import { AppCode } from '../../../services/app-code/contract/index.ts';
import { Back } from '../../../services/back/contract/index.ts';
import {
  AccountAsk,
  AccountAsked,
  Connections,
  Downloads,
  Who,
} from '../../shared/index.ts';
import { Place, Went } from './shared/index.ts';

export const TabsShape = Actor.define('Tabs', {
  description:
    'Where the signed-in User is: on the Computers tab, in the settings, or on the tab of one of their Apps. An App opened once keeps running behind the others',
  requires: [AppCode, Back, ...Replica.requires(KnownComputers, KnownReleases)],
  props: {
    ...Who.fields,
    connections: Connections,
    downloads: Downloads,
  },
  model: { at: Place, opened: Schema.Array(Schema.String) },
  message: {
    Went,
    AppGone: { app: Schema.String.annotate({ examples: ['todos', 'notes'] }) },
    AccountAsked,
  },
  emits: {
    AccountAsked: { ask: AccountAsk, apps: Schema.Array(Schema.String) },
  },
  data: { computers: KnownComputers.data, releases: KnownReleases.data },
});
