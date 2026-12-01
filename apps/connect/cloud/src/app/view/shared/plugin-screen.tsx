import type { ComponentType } from 'react';
import { PLUGIN_NAMES, plugins } from '../../logic/shared/index.ts';

type Drawn = ComponentType<{ readonly instance: unknown }>;

const openIn = (pages: Readonly<Record<string, unknown>>) =>
  PLUGIN_NAMES.find((each) => pages[each] !== undefined);

export const pluginScreenOf = (pages: Readonly<Record<string, unknown>>) => {
  const name = openIn(pages);
  if (name === undefined) return null;
  const View = plugins[name].View as Drawn;
  return <View instance={pages[name]} />;
};

export const pluginNestedOf = (pages: Readonly<Record<string, unknown>>) => {
  const name = openIn(pages);
  if (name === undefined) return null;
  const Nested = plugins[name].Nested as Drawn;
  return <Nested instance={pages[name]} />;
};
