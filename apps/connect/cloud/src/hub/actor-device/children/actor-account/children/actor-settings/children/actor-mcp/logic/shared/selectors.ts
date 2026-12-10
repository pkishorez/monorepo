import type { InstanceOf } from '@kestack/kabuki/types';
import type { McpShape } from './shape.ts';

type Listed = InstanceOf<typeof McpShape, 'Listed'>['state'];

export const claudeCommandOf = (url: string, token: string) =>
  `claude mcp add --transport http connect ${url} --header "Authorization: Bearer ${token}"`;

export const tokenRowsOf = ({ tokens, revoking }: Listed) =>
  [...tokens]
    .sort((one, other) => other.createdAt - one.createdAt)
    .map((token) => ({ ...token, revoking: revoking.includes(token.id) }));

export const DEFAULT_NAME = 'Claude';
