import { Option, Schema } from 'effect';
import { ReportedPlugin } from '@kestack/connect-plugin-contract/shared';

export const LIVE_PATH = '/live';

export const REPORT_PATH = '/report';

export const EVERY_PLUGIN = 'connect';

export const HUB_LIVE_PATH = '/rpc/live/';

export const LIVE_TYPE = 'application/x-ndjson';

export const LIVE_BEAT = 15_000;

export const LIVE_QUIET = 35_000;

export const LiveLine = Schema.Struct({
  plugins: Schema.Record(Schema.String, ReportedPlugin),
});
export type LiveLine = typeof LiveLine.Type;

export type LivePlugins = LiveLine['plugins'];

const Json = Schema.fromJsonString(LiveLine);

const encode = Schema.encodeSync(Json);

const decode = Schema.decodeUnknownOption(Json);

export const liveLine = (plugins: LivePlugins): string =>
  `${encode({ plugins })}\n`;

export const LIVE_EMPTY = '\n';

export const readLine = (line: string): LiveLine | null =>
  Option.getOrNull(decode(line));
