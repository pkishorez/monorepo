import { PluginUi } from '@kestack/connect-plugin/ui';
import { CodePlugin } from '@kestack/connect-plugin-code/api';
import {
  Code,
  CodeDevice,
  CodeNestedView,
  CodeReplica,
  CodeShape,
  CodeView,
} from './actor-code/index.ts';

export default PluginUi.define(
  CodePlugin,
  PluginUi.tree(CodePlugin, {
    page: CodeShape,
    live: Code,
    View: CodeView,
    Nested: CodeNestedView,
    replicas: [CodeReplica, CodeDevice],
  }),
);
