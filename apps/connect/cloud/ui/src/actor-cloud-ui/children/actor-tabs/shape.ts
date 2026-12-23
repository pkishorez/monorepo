import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import { KnownComputers, KnownReleases } from '../../../replica/index.ts';
import { AppCode } from '../../../services/app-code/contract/index.ts';
import { Back } from '../../../services/back/contract/index.ts';
import { Account, Connections, Downloads } from '../../shared/index.ts';
import { Place, Went } from './shared/index.ts';

export const TabsShape = Actor.define('Tabs', {
  description:
    'Where the signed-in User is: on the Computers tab, or on the tab of one of their Apps. An App opened once keeps running behind the others',
  requires: [AppCode, Back, ...Replica.requires(KnownComputers, KnownReleases)],
  props: {
    account: Account,
    connections: Connections,
    downloads: Downloads,
  },
  model: { at: Place, opened: Schema.Array(Schema.String) },
  message: {
    Went,
    AppGone: { app: Schema.String.annotate({ examples: ['todos', 'notes'] }) },
    SignOutAsked: {},
  },
  emits: { SignOutAsked: { apps: Schema.Array(Schema.String) } },
  data: { computers: KnownComputers.data, releases: KnownReleases.data },
});
