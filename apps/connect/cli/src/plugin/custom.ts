import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';

export {
  CustomManifest,
  CustomName,
  CustomPlugin,
  customPlugin,
  isCustom,
} from '../server/rpc/computer/contract/index.js';

export const Theme = Schema.Literals(['light', 'dark']);
export type Theme = typeof Theme.Type;

export const SandboxPath = Schema.String.check(
  Schema.isPattern(/^\/[^\s]*$/),
  Schema.isMaxLength(500),
);

export const SandboxState = Schema.Struct({
  path: SandboxPath,
  theme: Theme,
  palette: Schema.String,
  title: Schema.String,
  computer: Schema.Struct({ id: Schema.String, name: Schema.String }),
});
export type SandboxState = typeof SandboxState.Type;

export const Tone = Schema.Literals(['info', 'success', 'error']);
export type Tone = typeof Tone.Type;

const Line = (max: number) => Schema.String.check(Schema.isMaxLength(max));

export const WebAddress = Schema.String.check(
  Schema.isPattern(/^https?:\/\/[^\s]+$/),
  Schema.isMaxLength(2000),
);

export const SandboxApi = RpcGroup.make(
  Rpc.make('Watch', { success: SandboxState, stream: true }),
  Rpc.make('Navigate', {
    payload: { path: SandboxPath, replace: Schema.Boolean },
    success: Schema.Void,
  }),
  Rpc.make('Toast', {
    payload: { text: Line(300), tone: Tone },
    success: Schema.Void,
  }),
  Rpc.make('Confirm', {
    payload: {
      title: Line(120),
      body: Line(600),
      confirm: Line(40),
      destructive: Schema.Boolean,
    },
    success: Schema.Boolean,
  }),
  Rpc.make('Copy', { payload: { text: Line(20_000) }, success: Schema.Void }),
  Rpc.make('Open', { payload: { url: WebAddress }, success: Schema.Void }),
);

export const HELLO = 'ke-connect/sandbox';

export const TOKEN_META = 'ke-connect-sandbox';

export interface Hello {
  readonly type: typeof HELLO;
  readonly token: string;
}

export const isHello = (data: unknown): data is Hello =>
  typeof data === 'object' &&
  data !== null &&
  'type' in data &&
  data.type === HELLO &&
  'token' in data &&
  typeof data.token === 'string';

export const SANDBOX = 'allow-scripts allow-forms';

export const POLICY = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  'img-src data: blob:',
  'media-src data: blob:',
  'font-src data:',
  "connect-src 'none'",
  "form-action 'none'",
  "base-uri 'none'",
].join('; ');

const escaped = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export const sandboxDocument = (html: string, token: string) =>
  [
    '<!doctype html>',
    `<meta http-equiv="Content-Security-Policy" content="${escaped(POLICY)}">`,
    `<meta name="${TOKEN_META}" content="${escaped(token)}">`,
    html,
  ].join('');
