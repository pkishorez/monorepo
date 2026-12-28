import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { Replica } from '@kestack/replica-toolkit';
import type { InstanceOf } from '@kestack/kabuki/types';
import { Api } from './api/index.ts';
import type { PageData } from './api/index.ts';
import {
  askedOf,
  pageFields,
  pageMessages,
  pageRules,
  pageWorkers,
  unread,
} from './page.ts';
import { ErrorRead } from './reads.ts';
import { ErrorQuery } from './routes.ts';
import { Reloads } from './toasts.ts';

export const ErrorPage = Actor.define('Error', {
  requires: [Api, Reloads, Navigation, ...Replica.requires(ErrorRead)],
  props: { query: Schema.Struct(ErrorQuery) },
  data: { page: ErrorRead.data },
  model: pageFields,
  message: pageMessages,
});

const fresh: InstanceOf<typeof ErrorPage>['model'] = unread;

export const ErrorPageLive = ErrorPage.build({
  init: () => ({ model: fresh }),
  data: {
    page: ErrorRead.read(({ props }) => ({ asked: askedOf(props) })),
  },
  workers: pageWorkers<PageData>(),
  on: pageRules(ErrorRead, { fresh: () => fresh }),
});
