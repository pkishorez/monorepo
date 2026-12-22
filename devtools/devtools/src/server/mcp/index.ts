import { McpProtocol, McpServer } from 'effect/ai';

export const MCP_PATH = '/mcp';

const INSTRUCTIONS =
  'DevTools for local development. Every Kabuki app open in a browser while DevTools runs is a Kabuki Session: kabuki_sessions lists them by name, the other kabuki_* tools read and drive one, and play its Scenes when it runs in fake mode, and js_eval runs code in its page. The Workbench runs the apps a project’s workbench.ts describes: workbench_apps lists the apps of the worktree you work in and what runs, workbench_start builds and starts them, workbench_stop stops them, and workbench_log says what one printed. An app that needs a sign-in prints a link in its log. With the fake auth its own log says how to sign in as a test person; with the real Google give the link to the user.';

export const mcpLive = ({
  version,
  ownOrigins,
}: {
  readonly version: string;
  readonly ownOrigins: ReadonlyArray<string>;
}) =>
  McpServer.layerHttp({
    name: 'devtools',
    version,
    instructions: INSTRUCTIONS,
    path: MCP_PATH,
    protocols: [
      McpProtocol.v2025_11_25,
      McpProtocol.v2025_06_18,
      McpProtocol.v2025_03_26,
    ],
    allowedOrigins: ownOrigins,
    allowSessionTermination: true,
  });
