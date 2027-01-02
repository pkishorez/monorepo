import { Clock, Effect, Layer, Schema } from 'effect';
import { Base64Url } from 'effect/encoding';
import { FILES_PREFIX } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { ShownFiles } from '../contract/index.ts';
import { fileFinder, linksWith } from '../shared/index.ts';

const Signed = Schema.fromJsonString(
  Schema.Struct({
    until: Schema.Finite,
    place: Schema.Union([
      Schema.Struct({
        path: Schema.String,
        name: Schema.String,
        said: Schema.optionalKey(Schema.String),
      }),
      Schema.Struct({ chatId: Schema.String, picture: Schema.String }),
    ]),
  }),
);

const encoder = new TextEncoder();

export const signedShownFilesLayer = Layer.effect(ShownFiles)(
  Effect.gen(function* () {
    const { find, fileAt } = yield* fileFinder;
    const secret = yield* Effect.promise(() =>
      crypto.subtle.generateKey({ name: 'HMAC', hash: 'SHA-256' }, false, [
        'sign',
        'verify',
      ]),
    );
    return {
      links: linksWith(find, ({ place }, until) =>
        Effect.gen(function* () {
          const said = Base64Url.encode(JSON.stringify({ until, place }));
          const mac = yield* Effect.promise(() =>
            crypto.subtle.sign('HMAC', secret, encoder.encode(said)),
          );
          return `${FILES_PREFIX}/${said}.${Base64Url.encode(new Uint8Array(mac))}`;
        }),
      ),
      open: (token) =>
        Effect.gen(function* () {
          const [said = '', mac = ''] = token.split('.');
          const given = Uint8Array.from(
            yield* Effect.fromResult(Base64Url.decode(mac)),
          );
          const isOurs = yield* Effect.promise(() =>
            crypto.subtle.verify('HMAC', secret, given, encoder.encode(said)),
          );
          if (!isOurs) return null;
          const { until, place } = yield* Schema.decodeEffect(Signed)(
            yield* Effect.fromResult(Base64Url.decodeString(said)),
          );
          return until <= (yield* Clock.currentTimeMillis)
            ? null
            : yield* fileAt(place);
        }).pipe(Effect.orElseSucceed(() => null)),
    };
  }),
);
