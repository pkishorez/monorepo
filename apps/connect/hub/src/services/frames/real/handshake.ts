import type { FrameAt, FrameMark } from '../contract/index.ts';

const MARK: keyof FrameMark = 'data-app-frame';

const framesHere = () =>
  document.querySelectorAll<HTMLIFrameElement>(`iframe[${MARK}]`);

const isSandboxed = (frame: HTMLIFrameElement) => {
  const sandbox = frame.getAttribute('sandbox');
  return (
    sandbox !== null && !sandbox.split(/\s+/).includes('allow-same-origin')
  );
};

const originOf = (frame: HTMLIFrameElement) => {
  const url = new URL(frame.src);
  return url.origin === 'null' ? `${url.protocol}//${url.host}` : url.origin;
};

const parseAt = (frame: HTMLIFrameElement): FrameAt | null => {
  const mark = frame.getAttribute(MARK);
  if (mark === null) return null;
  const slash = mark.indexOf('/');
  if (slash <= 0 || slash === mark.length - 1) return null;
  return { plugin: mark.slice(0, slash), account: mark.slice(slash + 1) };
};

export interface Heard {
  readonly at: FrameAt;
  readonly frame: HTMLIFrameElement;
}

export const frameOf = (event: MessageEvent): Heard | null => {
  for (const frame of framesHere()) {
    const page = frame.contentWindow;
    if (page === null || event.source !== page) continue;
    const sandboxed = isSandboxed(frame);
    if (!sandboxed && event.origin !== originOf(frame)) continue;
    const at = parseAt(frame);
    if (at === null) continue;
    return { at, frame };
  }
  return null;
};
