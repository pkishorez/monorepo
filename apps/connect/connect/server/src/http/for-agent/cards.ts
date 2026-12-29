import { Option, Schema } from 'effect';
import { McpSchema } from 'effect/ai';
import { ShownCards } from '@kestack/connect-contracts/cards';

const readCards = Schema.decodeUnknownOption(ShownCards);

export const cardsFrom = (
  computerId: string,
  result: McpSchema.CallToolResult,
) =>
  Option.match(readCards(result.structuredContent), {
    onNone: () => result,
    onSome: (shown) => {
      const structuredContent = { ...shown, computerId };
      return new McpSchema.CallToolResult({
        ...result,
        structuredContent,
        content: [{ type: 'text', text: JSON.stringify(structuredContent) }],
      });
    },
  });
