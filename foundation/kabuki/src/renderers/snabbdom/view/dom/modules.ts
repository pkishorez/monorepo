import type { Module } from 'snabbdom';
import { attributesModule } from 'snabbdom/build/modules/attributes.js';
import { classModule } from 'snabbdom/build/modules/class.js';
import { datasetModule } from 'snabbdom/build/modules/dataset.js';
import { eventListenersModule } from 'snabbdom/build/modules/eventlisteners.js';
import { propsModule } from 'snabbdom/build/modules/props.js';
import type { Heard } from '../shared/index.ts';
import type { Fields } from './fields.ts';
import { styleModule } from './style.ts';

const listenerModule: Module = {
  update: (was: Heard, now: Heard) => {
    if (now.data?.on) now.listener ??= was.listener;
  },
};

export const modulesWith = (
  fields: Fields,
  own: ReadonlyArray<Module>,
): Array<Module> => [
  attributesModule,
  propsModule,
  classModule,
  datasetModule,
  styleModule,
  eventListenersModule,
  listenerModule,
  fields.module,
  ...own,
];
