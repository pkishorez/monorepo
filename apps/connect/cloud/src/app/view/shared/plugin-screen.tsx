import type { ComponentType } from 'react';
import { PLUGIN_NAMES, plugins, uiOf } from '../../logic/shared/index.ts';

export const pluginScreenOf = (pages: Readonly<Record<string, unknown>>) => {
  const name = PLUGIN_NAMES.find((each) => pages[each] !== undefined);
  if (name === undefined) return null;
  const View = plugins[name].View as ComponentType<{
    readonly instance: unknown;
  }>;
  return <View instance={pages[name]} />;
};

export const pluginEmptyOf = (plugin: string | undefined) => {
  const Empty = uiOf(plugin ?? '')?.empty as ComponentType | undefined;
  return Empty === undefined ? null : <Empty />;
};
