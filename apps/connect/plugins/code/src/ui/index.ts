import { SquareTerminalIcon } from 'lucide-react';
import { PluginUi } from '@kestack/connect/plugin/ui';
import { CodePlugin } from '@kestack/connect-plugin-code/api';
import {
  Code,
  CodeDevice,
  CodeNestedView,
  CodeReplica,
  CodeShape,
  CodeView,
} from './actor-code/index.ts';

export default PluginUi.make(CodePlugin, {
  title: 'Code',
  icon: SquareTerminalIcon,
  page: CodeShape,
  live: Code,
  replicas: [CodeReplica, CodeDevice],
  View: CodeView,
  Nested: CodeNestedView,
});
