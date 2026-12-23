import { Effect, Layer, Option, Schema, Stream } from 'effect';
import { FetchHttpClient, HttpClient, HttpClientResponse } from 'effect/http';
import { appUiPath } from '@kestack/connect-contracts/cloud-server/for-cloud-ui';
import { MANIFEST_FILE, UI_FILE } from '@kestack/connect-sdk/contract';
import { Downloads } from '../../downloads/contract/index.ts';
import type { Download } from '../../downloads/contract/index.ts';
import { AppCode, AppCodeUnreachable } from '../contract/index.ts';

const PATIENCE = '60 seconds';

const Manifest = Schema.Struct({
  sha256: Schema.Struct({ [UI_FILE]: Schema.String }),
});

const everyVersion = (id: string) => `code:${id}@`;

const hasEnded = ({ status }: Download) =>
  status._tag === 'Done' || status._tag === 'Failed';

const unreachable = ({ message }: { readonly message: string }) =>
  new AppCodeUnreachable({ message });

export const keptAppCodeLayer = (cloud: string) =>
  Layer.effect(AppCode)(
    Effect.gen(function* () {
      const downloads = yield* Downloads;
      const http = yield* HttpClient.HttpClient;

      const fetchCode = (id: string, version: string) =>
        Effect.gen(function* () {
          const url = `${cloud}${appUiPath(id, version)}`;
          const name = `${everyVersion(id)}${version}`;
          const { sha256 } = yield* http.get(new URL(MANIFEST_FILE, url)).pipe(
            Effect.flatMap(HttpClientResponse.filterStatusOk),
            Effect.flatMap(HttpClientResponse.schemaBodyJson(Manifest)),
            Effect.mapError(() =>
              unreachable({ message: 'Cloud can’t be reached' }),
            ),
            Effect.provideService(HttpClient.TracerPropagationEnabled, false),
          );
          yield* downloads.start({
            id: name,
            url,
            title: `${id} ${version}`,
            sha256: sha256[UI_FILE],
          });
          const ended = yield* downloads.list.pipe(
            Stream.map((list) => list.find((one) => one.id === name)),
            Stream.filter((one) => one !== undefined && hasEnded(one)),
            Stream.runHead,
          );
          const status = Option.getOrUndefined(ended)?.status;
          if (status?._tag === 'Failed')
            return yield* unreachable({ message: status.why });
          return yield* downloads.open(name);
        });

      const dropOthers = (id: string, version: string) =>
        Effect.gen(function* () {
          const list = yield* Stream.runHead(downloads.list);
          const others = Option.getOrElse(list, () => []).filter(
            (one) =>
              one.id.startsWith(everyVersion(id)) &&
              one.id !== `${everyVersion(id)}${version}`,
          );
          yield* Effect.forEach(others, (one) => downloads.remove(one.id), {
            discard: true,
          });
        });

      return {
        get: ({ id, version }) =>
          downloads.open(`${everyVersion(id)}${version}`).pipe(
            Effect.catch(() => fetchCode(id, version)),
            Effect.tap(() => Effect.ignore(dropOthers(id, version))),
            Effect.mapError(unreachable),
            Effect.timeoutOrElse({
              duration: PATIENCE,
              orElse: () =>
                Effect.fail(
                  unreachable({ message: `No answer in ${PATIENCE}` }),
                ),
            }),
          ),
      };
    }),
  ).pipe(Layer.provide(FetchHttpClient.layer));
