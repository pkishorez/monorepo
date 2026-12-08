// Stands in for `@kestack/web-platform/pwa/worker` when testing the built-in entry.
export const runServiceWorker = (options) => {
  self.__PWA_DEFAULT_ENTRY__ = true;
  for (const plugin of options.plugins) plugin.start(self);
};
