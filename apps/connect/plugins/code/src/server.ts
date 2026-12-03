import { Plugin } from '@kestack/connect-plugin';
import { realEdges } from './edges/real.ts';
import { CodePlugin } from './plugin.ts';
import { serveCode } from './serve/index.ts';

export default Plugin.server(CodePlugin, serveCode(realEdges));
