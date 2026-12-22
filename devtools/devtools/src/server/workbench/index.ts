import { Layer } from 'effect';
import { workbenchTools } from './mcp/workbench/real/index.js';
import { projectsLayer } from './services/projects/real/index.js';

export const workbenchRoutes = (options: WorkbenchRoutesOptions) =>
  workbenchTools.pipe(Layer.provide(projectsLayer(options)));

export interface WorkbenchRoutesOptions {
  readonly dataFolder: string;
}
