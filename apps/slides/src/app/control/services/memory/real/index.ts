import { Effect, Layer, Option, Schema } from 'effect';
import type { Watched } from '../../../../logic/shared/index.ts';
import {
  FIRST_STAGE_SIZE,
  Frame,
  StageSize,
} from '../../../../logic/shared/index.ts';
import { Memory } from '../contract/index.ts';

const isFrame = Schema.is(Frame);

const Saved = Schema.Struct({
  id: Schema.String,
  app: Schema.String,
  title: Schema.String,
  frame: Schema.optional(Schema.Unknown),
});

const current = (saved: typeof Saved.Type): Watched => ({
  id: saved.id,
  app: saved.app,
  title: saved.title,
  ...(isFrame(saved.frame) ? { frame: saved.frame } : {}),
});

const Kept = Schema.Struct({
  watched: Schema.Array(Saved),
  follow: Schema.Boolean,
  stageSize: Schema.optional(StageSize),
  onTop: Schema.optional(Schema.Boolean),
});
const decode = Schema.decodeUnknownOption(Kept);

const keyOf = (show: string) => `slides:show:${show}`;

export const memoryLayer = Layer.succeed(Memory)({
  recall: (show) =>
    Effect.sync(() => {
      try {
        const text = localStorage.getItem(keyOf(show));
        if (text === null) return null;
        const kept = Option.getOrNull(decode(JSON.parse(text)));
        return kept === null
          ? null
          : {
              ...kept,
              watched: kept.watched.map(current),
              stageSize: kept.stageSize ?? FIRST_STAGE_SIZE,
              onTop: kept.onTop ?? false,
            };
      } catch {
        return null;
      }
    }),
  keep: (show, remembered) =>
    Effect.sync(() => {
      try {
        localStorage.setItem(keyOf(show), JSON.stringify(remembered));
      } catch {}
    }),
});
