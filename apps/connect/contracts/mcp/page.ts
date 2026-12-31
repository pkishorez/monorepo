import { Cause, Effect, Schema } from 'effect';
import { McpSchema, McpServer } from 'effect/ai';
import type { OfferedTool } from './offer.ts';

const PAGE_TYPE = 'text/html;profile=mcp-app';

export const pageUri = ({ _meta }: McpSchema.Tool) => {
  const ui = _meta?.['ui'] as { readonly resourceUri?: unknown } | undefined;
  return typeof ui?.resourceUri === 'string' ? ui.resourceUri : null;
};

export const offerPages = <R>(
  now: Effect.Effect<ReadonlyArray<OfferedTool>, never, R>,
) =>
  McpServer.resource`ui://${McpSchema.param('app', Schema.String)}/${McpSchema.param('page', Schema.String)}`(
    {
      name: 'Cards',
      mimeType: PAGE_TYPE,
      content: (uri) =>
        Effect.gen(function* () {
          const offered = (yield* now).find(
            ({ tool }) => pageUri(tool) === uri,
          );
          const page = yield* offered?.page ?? Effect.succeed(null);
          return (
            page ?? (yield* new Cause.NoSuchElementError(`${uri} is gone`))
          );
        }),
    },
  );
