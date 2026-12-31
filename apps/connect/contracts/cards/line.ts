export const CARDS_PROTOCOL = '2026-01-26';

export const TOLD = {
  input: 'ui/notifications/tool-input',
  result: 'ui/notifications/tool-result',
  ready: 'ui/notifications/initialized',
  size: 'ui/notifications/size-changed',
  context: 'ui/notifications/host-context-changed',
} as const;

export const ASKED = {
  begin: 'ui/initialize',
  end: 'ui/resource-teardown',
  tool: 'tools/call',
} as const;

const NO_SUCH_CALL = -32601;
const FAILED = -32000;

interface Said {
  readonly jsonrpc?: unknown;
  readonly id?: number | string;
  readonly method?: string;
  readonly params?: unknown;
  readonly result?: unknown;
  readonly error?: { readonly message: string };
}

export interface CardLine {
  readonly ask: (method: string, params: object) => Promise<unknown>;
  readonly tell: (method: string, params: object) => void;
  readonly close: () => void;
}

export const openCardLine = (
  there: Window,
  answers: Readonly<Record<string, (params: any) => unknown>>,
): CardLine => {
  const waiting = new Map<unknown, PromiseWithResolvers<unknown>>();
  let asked = 0;
  const say = (message: object) =>
    there.postMessage({ jsonrpc: '2.0', ...message }, '*');
  const answer = async (id: Said['id'], method: string, params: unknown) => {
    const found = answers[method];
    if (id === undefined) return found?.(params);
    if (found === undefined)
      return say({
        id,
        error: { code: NO_SUCH_CALL, message: `There is no ${method}` },
      });
    try {
      say({ id, result: (await found(params)) ?? {} });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      say({ id, error: { code: FAILED, message } });
    }
  };
  const hear = ({ source, data }: MessageEvent<Said | null | undefined>) => {
    if (source !== there || data?.jsonrpc !== '2.0') return;
    const { id, method, params, result, error } = data;
    if (method !== undefined) return void answer(id, method, params);
    const asking = waiting.get(id);
    waiting.delete(id);
    if (error === undefined) asking?.resolve(result);
    else asking?.reject(new Error(error.message));
  };
  addEventListener('message', hear);
  return {
    ask: (method, params) => {
      const asking = Promise.withResolvers<unknown>();
      asked += 1;
      waiting.set(asked, asking);
      say({ id: asked, method, params });
      return asking.promise;
    },
    tell: (method, params) => say({ method, params }),
    close: () => removeEventListener('message', hear),
  };
};
