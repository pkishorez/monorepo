import { Schema } from 'effect';
import { Plugin, Replica } from '@kestack/connect-plugin/ui';
import {
  catalog,
  Edit,
  ItemUnavailable,
  journal,
  patchFor,
  positions,
  setup,
} from '../../actions.ts';
import { ExplainerPlugin } from '../../plugin.ts';

export const Catalog = Plugin.collection('catalog', {
  plugin: ExplainerPlugin,
  from: catalog,
});

export const Positions = Plugin.collection('positions', {
  plugin: ExplainerPlugin,
  from: positions,
});

export const Journal = Plugin.collection('journal', {
  plugin: ExplainerPlugin,
  from: journal,
});

export const Setup = Plugin.collection('setup', {
  plugin: ExplainerPlugin,
  from: setup,
});

export const collections = [Catalog, Positions, Journal, Setup] as const;

export const EditItem = Replica.mutation('EditItem', {
  requires: { catalog: Catalog },
  args: Schema.Struct({
    computer: Schema.String,
    edit: Schema.Union([Edit.cases.Retry, Edit.cases.Mark]),
  }),
  error: ItemUnavailable,
  optimistic: ({ computer, edit }, handles) =>
    handles.catalog.at({ computer }).update(edit.id, (row) => {
      const patch = patchFor(row, edit);
      if (patch) Object.assign(row, patch);
    }),
  run: ({ computer, edit }) =>
    Plugin.client(ExplainerPlugin).on(computer).edit_catalog({ edit }),
  commit: (row, { computer }, handles) =>
    handles.catalog.at({ computer }).upsert([row]),
});
