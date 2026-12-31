import { Option, Schema } from 'effect';
import { McpSchema } from 'effect/ai';
import { ShownCards } from '@kestack/connect-contracts/cards';

const readCards = Schema.decodeUnknownOption(ShownCards);

export const cardsFrom = (
  from: Required<Pick<ShownCards, 'app' | 'computerId'>>,
  result: McpSchema.CallToolResult,
) =>
  Option.match(readCards(result.structuredContent), {
    onNone: () => result,
    onSome: (shown) => {
      const structuredContent = { ...shown, ...from };
      return new McpSchema.CallToolResult({
        ...result,
        structuredContent,
        content: [{ type: 'text', text: JSON.stringify(structuredContent) }],
      });
    },
  });
