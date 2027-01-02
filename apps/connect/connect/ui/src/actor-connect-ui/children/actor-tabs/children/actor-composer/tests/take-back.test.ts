import { Effect } from 'effect';
import { expect, it } from 'vitest';
import {
  FilesToSend,
  filesToSend,
  MessagesToSend,
  messagesToSend,
  SendToChat,
} from '../../../../../../replica/index.ts';
import {
  AT,
  file,
  message,
  onDevice,
  selfHere,
} from '../../../tests/device.ts';
import { takeBack } from '../effects/index.ts';

const cancelled = (isHandedOver: boolean) =>
  onDevice(
    Effect.gen(function* () {
      const back: Array<unknown> = [];
      const waiting = message('first', ['a'], { isTakenBack: true });
      yield* FilesToSend.effect.upsert(AT, [
        file('a', { promptId: 'first', isThere: true }),
      ]);
      yield* MessagesToSend.effect.upsert(AT, [waiting]);
      if (isHandedOver) yield* SendToChat.effect.run({ ...AT, ...waiting });
      yield* takeBack(
        selfHere((sent) => Effect.sync(() => void back.push(sent))),
        'first',
      );
      expect(yield* messagesToSend(AT)).toEqual([]);
      return { back, file: (yield* filesToSend(AT))[0]?.promptId };
    }),
  );

it('gives back the words and files of a message that is cancelled', async () => {
  expect(await cancelled(false)).toEqual({
    back: [{ _tag: 'TakenBack', text: 'first' }],
    file: null,
  });
});

it('gives nothing back of a message that is on its way already', async () => {
  expect(await cancelled(true)).toEqual({ back: [], file: 'first' });
});
