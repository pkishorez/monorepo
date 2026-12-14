import type { FrameAt, FrameMark } from '../contract/index.ts';

const MARK: keyof FrameMark = 'data-app-frame';

const framesHere = () =>
  document.querySelectorAll<HTMLIFrameElement>(`iframe[${MARK}]`);

const originOf = (frame: HTMLIFrameElement) => {
  const url = new URL(frame.src);
  return url.origin === 'null' ? `${url.protocol}//${url.host}` : url.origin;
};

const isFrom = (event: MessageEvent, frame: HTMLIFrameElement) =>
  event.source === frame.contentWindow && event.origin === originOf(frame);

const parseAt = (frame: HTMLIFrameElement): FrameAt | null => {
  const mark = frame.getAttribute(MARK);
  if (mark === null) return null;
  const slash = mark.indexOf('/');
  if (slash <= 0 || slash === mark.length - 1) return null;
  return { plugin: mark.slice(0, slash), account: mark.slice(slash + 1) };
};

export const frameOf = (
  event: MessageEvent,
): { readonly at: FrameAt; readonly frame: HTMLIFrameElement } | null => {
  for (const frame of framesHere()) {
    if (!isFrom(event, frame)) continue;
    const at = parseAt(frame);
    if (at !== null) return { at, frame };
  }
  return null;
};
