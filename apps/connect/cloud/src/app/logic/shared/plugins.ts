export const hosted = {
  todos: { title: 'Todos' },
  bot: { title: 'Bot' },
  video: { title: 'Video' },
  code: { title: 'Code' },
};

export type PluginName = keyof typeof hosted;

export const PLUGIN_NAMES = Object.keys(hosted) as ReadonlyArray<PluginName>;

export const isOfficial = (plugin: string): plugin is PluginName =>
  Object.hasOwn(hosted, plugin);

export const pluginTitle = (plugin: string) =>
  isOfficial(plugin)
    ? hosted[plugin].title
    : plugin.charAt(0).toUpperCase() + plugin.slice(1);
