import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/next/routing';
import type { InstanceOf } from '@kestack/kabuki/types';
import { Api, PageData } from './api/index.ts';
import {
  loadFields,
  loadMessages,
  loadRules,
  pageWorkers,
  unloaded,
} from './load.ts';
import { ErrorQuery } from './routes.ts';
import { Reloads } from './toasts.ts';

export const ErrorPage = Actor.define('Error', {
  requires: [Api, Reloads, Navigation],
  props: { query: Schema.Struct(ErrorQuery) },
  model: loadFields(PageData),
  message: loadMessages(PageData),
});

const fresh: InstanceOf<typeof ErrorPage>['model'] = unloaded;

export const ErrorPageLive = ErrorPage.build({
  init: () => ({ model: fresh }),
  workers: pageWorkers('error', PageData),
  on: loadRules(fresh),
});
