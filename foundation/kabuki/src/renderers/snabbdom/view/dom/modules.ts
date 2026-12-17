import type { Module } from 'snabbdom';
import { attributesModule } from 'snabbdom/build/modules/attributes.js';
import { classModule } from 'snabbdom/build/modules/class.js';
import { datasetModule } from 'snabbdom/build/modules/dataset.js';
import { eventListenersModule } from 'snabbdom/build/modules/eventlisteners.js';
import { propsModule } from 'snabbdom/build/modules/props.js';
import { isPart } from '../shared/index.ts';
import type { Heard } from '../shared/index.ts';
import type { Fields } from './fields.ts';
import { styleModule } from './style.ts';

const listenerModule: Module = {
  update: (was: Heard, now: Heard) => {
    if (now.data?.on) now.listener ??= was.listener;
  },
};

const toldOfElements = (module: Module): Module => {
  const { update } = module;
  if (!update) return module;
  return {
    ...module,
    update: (was, now) => {
      if (!isPart(now)) update(was, now);
    },
  };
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
  ...own.map(toldOfElements),
];
