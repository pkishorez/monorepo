import type { IncomingMessage, ServerResponse } from 'node:http';
import type { EnvironmentModuleNode, ViteDevServer } from 'vite';

export const DEV_STYLES = '@kabuki-start/styles.css';

const CSS = /\.(css|less|sass|scss|styl|stylus|pcss|postcss|sss)(?:$|\?)/;
const NOT_A_STYLESHEET = /[?&](?:inline|url|raw|worker|sharedworker)\b/;

const stylesOf = (
  graph: {
    readonly getModulesByFile: (
      file: string,
    ) => Set<EnvironmentModuleNode> | undefined;
  },
  files: ReadonlyArray<string>,
): ReadonlyArray<string> => {
  const styles: Array<string> = [];
  const seen = new Set<EnvironmentModuleNode>();
  const walk = (module: EnvironmentModuleNode) => {
    if (seen.has(module)) return;
    seen.add(module);
    if (CSS.test(module.url)) {
      if (!NOT_A_STYLESHEET.test(module.url)) styles.push(module.url);
      return;
    }
    for (const imported of module.importedModules) walk(imported);
  };
  for (const file of files)
    for (const module of graph.getModulesByFile(file) ?? []) walk(module);
  return styles;
};

export const serveStyles =
  (server: ViteDevServer, files: () => ReadonlyArray<string>) =>
  (incoming: IncomingMessage, outgoing: ServerResponse, next: () => void) => {
    const base = server.config.base;
    if (incoming.url?.split('?')[0] !== `${base}${DEV_STYLES}`) return next();
    const environments = Object.values(server.environments);
    const drawn = environments
      .filter((environment) => environment.name !== 'client')
      .flatMap((environment) => stylesOf(environment.moduleGraph, files()));
    const styles = [
      ...new Set(
        drawn.length > 0
          ? drawn
          : stylesOf(server.environments.client!.moduleGraph, files()),
      ),
    ];
    outgoing.setHeader('content-type', 'text/css');
    outgoing.setHeader('cache-control', 'no-store');
    outgoing.end(
      styles
        .map((url) => {
          const href = `${base}${url.replace(/^\//, '')}${url.includes('?') ? '&' : '?'}direct`;
          return `@import url(${JSON.stringify(href)});`;
        })
        .join('\n'),
    );
  };
