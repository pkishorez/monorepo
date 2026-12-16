import { describe, expect, it } from 'vitest';
import type { Request } from '@kestack/ai-toolkit/agent';
import { allowedRequest, replyFor } from '../logic/workers/agent.js';

const asked = (native: unknown): Request => ({
  id: '0',
  kind: 'approval',
  title: 'Allow this?',
  items: [
    {
      id: 'decision',
      text: 'Allow this?',
      choices: [
        { id: 'accept', label: 'Allow' },
        { id: 'acceptForSession', label: 'Allow for this session' },
        { id: 'decline', label: 'Deny' },
      ],
      multiple: false,
      other: false,
      secret: false,
    },
  ],
  native,
});

const codexTool = (serverName: string) =>
  asked({
    method: 'mcpServer/elicitation/request',
    id: 0,
    params: {
      serverName,
      mode: 'form',
      _meta: {
        codex_approval_kind: 'mcp_tool_call',
        tool_name: 'create_explainer',
      },
    },
  });

describe("a harness's own question", () => {
  it("lets Codex call the app's tools, which the gate holds for the User", () => {
    const request = codexTool('connect');
    expect(allowedRequest(request)).toBe(true);
    expect(replyFor(request, true, '')).toEqual({
      decision: { choices: ['accept'], text: '' },
    });
  });

  it("lets Claude call the app's tools", () => {
    expect(
      allowedRequest(asked({ toolName: 'mcp__connect__create_explainer' })),
    ).toBe(true);
  });

  it('refuses another MCP server and a command', () => {
    expect(allowedRequest(codexTool('github'))).toBe(false);
    expect(
      allowedRequest(
        asked({
          method: 'item/commandExecution/requestApproval',
          id: 1,
          params: { command: 'rm -rf .', serverName: 'connect' },
        }),
      ),
    ).toBe(false);
  });
});
