import bot from '@kestack/connect-plugin-bot/ui';
import code from '@kestack/connect-plugin-code/ui';
import todos from '@kestack/connect-plugin-todos/ui';
import video from '@kestack/connect-plugin-video/ui';

export const plugins = { todos, bot, video, code };

type Plugins = typeof plugins;

export type PluginName = keyof Plugins;

const entries = Object.entries(plugins) as ReadonlyArray<
  [PluginName, Plugins[PluginName]]
>;

export const pluginPages = Object.fromEntries(
  entries.map(([name, ui]) => [name, ui.page]),
) as { readonly [K in PluginName]: Plugins[K]['page'] };

export const pluginLives = Object.fromEntries(
  entries.map(([name, ui]) => [name, ui.live]),
) as { readonly [K in PluginName]: Plugins[K]['live'] };

export const PLUGIN_NAMES = entries.map(([name]) => name);

type ReplicaOf<K extends PluginName> = Plugins[K]['replicas'][number];

export const pluginReplicas = entries.flatMap(
  ([, ui]): ReadonlyArray<ReplicaOf<PluginName>> => ui.replicas,
);

export const hasUi = (plugin: string): plugin is PluginName =>
  Object.hasOwn(plugins, plugin);

export const uiOf = (plugin: string) =>
  hasUi(plugin) ? plugins[plugin] : null;

export const pluginTitle = (plugin: string) =>
  uiOf(plugin)?.title ?? plugin.charAt(0).toUpperCase() + plugin.slice(1);

export const pluginRoute = (plugin: string) => ({ _tag: plugin });
