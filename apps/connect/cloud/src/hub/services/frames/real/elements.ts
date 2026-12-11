import type { FrameTold } from '@kestack/connect-protocol/frame';
import type { FrameAt, FrameMark } from '../contract/index.ts';

const MARK: keyof FrameMark = 'data-app-frame';

export const frameAt = (at: FrameAt) =>
  document.querySelector<HTMLIFrameElement>(
    `iframe[${MARK}="${CSS.escape(`${at.plugin}/${at.account}`)}"]`,
  );

const framesHere = () =>
  document.querySelectorAll<HTMLIFrameElement>(`iframe[${MARK}]`);

const originOf = (frame: HTMLIFrameElement) => new URL(frame.src).origin;

export const isFrom = (event: MessageEvent, frame: HTMLIFrameElement) =>
  event.source === frame.contentWindow && event.origin === originOf(frame);

export const frameBehind = (event: MessageEvent) =>
  [...framesHere()].find((frame) => isFrom(event, frame)) ?? null;

const transferOf = (told: FrameTold): Array<Transferable> =>
  told._tag === 'PhoneAnswered' && told.answer._tag === 'Piece'
    ? [told.answer.bytes.buffer as ArrayBuffer]
    : [];

export const post = (frame: HTMLIFrameElement, told: FrameTold) =>
  frame.contentWindow?.postMessage(told, {
    targetOrigin: originOf(frame),
    transfer: transferOf(told),
  });
