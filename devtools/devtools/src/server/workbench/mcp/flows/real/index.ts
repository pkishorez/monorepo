import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { Effect, Layer, Option } from 'effect';
import { McpServer } from 'effect/ai';
import { Tunnel } from '../../../../tunnel/contract/index.js';
import { linkThrough } from '../../../../tunnel/shared/index.js';
import { InstanceRefused } from '../../../rpc/workbench/contract/index.js';
import { FlowPages } from '../../../services/flow-pages/contract/index.js';
import { FlowSites } from '../../../services/flow-sites/contract/index.js';
import { Projects } from '../../../services/projects/contract/index.js';
import { Videos } from '../../../services/videos/contract/index.js';
import type { Video } from '../../../services/videos/contract/index.js';
import { Wifi } from '../../../services/wifi/contract/index.js';
import { FlowsTools } from '../contract/index.js';
import {
  counted,
  flowsNamed,
  flowsText,
  nextText,
  problemAt,
  testedText,
} from './listed.js';

const LONGEST_RECORDING = '45 seconds';

const refuse = ({ message }: { readonly message: string }) =>
  new InstanceRefused({ message });

const idOfOwn = (story: ReadonlyArray<string>) =>
  `story-${createHash('sha256').update(story.join('\n')).digest('hex').slice(0, 8)}`;

const printedVideo = ({ file, seconds, problem }: Video) =>
  [
    file,
    `${Math.round(seconds)} s`,
    ...(problem === null ? [] : [problem]),
  ].join('\n');

export const handlers = ({ devtools }: { readonly devtools: string }) =>
  FlowsTools.toLayer(
    Effect.gen(function* () {
      const projects = yield* Projects;
      const sites = yield* FlowSites;
      const pages = yield* FlowPages;
      const videos = yield* Videos;
      const wifi = yield* Wifi;
      const tunnel = yield* Tunnel;

      const builtFor = (asked: {
        readonly folder: string;
        readonly app: string;
      }) =>
        Effect.gen(function* () {
          const at = yield* projects.worktreeHolding(asked.folder);
          const site = yield* sites.build({ at, app: asked.app });
          const address = `${devtools}${site.path}`;
          const listed = yield* Effect.mapError(pages.listed(address), refuse);
          return { at, site, address, listed };
        });

      const asked = (
        listed: Effect.Success<ReturnType<typeof builtFor>>['listed'],
        {
          flows,
          story,
        }: {
          readonly flows?: ReadonlyArray<string>;
          readonly story?: ReadonlyArray<string>;
        },
      ) =>
        story === undefined
          ? Effect.map(
              flowsNamed(
                listed,
                flows ??
                  listed.flows.flatMap(({ id, depth }) =>
                    depth === 0 ? [id] : [],
                  ),
              ),
              (found) => found.map(({ id, story }) => ({ id, story })),
            )
          : Effect.succeed([{ id: idOfOwn(story), story }]);

      return {
        flows_build: ({ changed, ...params }) =>
          Effect.gen(function* () {
            const { site, address, listed } = yield* builtFor(params);
            const flagged = yield* flowsNamed(listed, changed);
            yield* sites.flag(
              site,
              flagged.map(({ id }) => id),
            );
            const onWifi = yield* Effect.match(wifi.address, {
              onFailure: ({ message }) => `Wi-Fi: ${message}`,
              onSuccess: (here) =>
                `Same Wi-Fi: ${here}${site.path}  (the phone warns about the certificate the first time: go on to the website)`,
            });
            const open = yield* tunnel.now;
            return [
              `${site.app}: ${counted(flagged.length)} flagged as changed, of ${listed.flows.filter(({ kind }) => kind !== 'group').length}`,
              `This Mac: ${address}`,
              onWifi,
              ...(open === null
                ? []
                : [`Anywhere: ${linkThrough(open, site.path)}`]),
            ].join('\n');
          }),
        flows_list: ({ story, ...params }) =>
          Effect.gen(function* () {
            const { site, listed } = yield* builtFor(params);
            return story === undefined
              ? flowsText(listed, yield* sites.noted(site))
              : nextText(listed, story);
          }),
        flows_test: (params) =>
          Effect.gen(function* () {
            const { site, address, listed } = yield* builtFor(params);
            const wanted = yield* asked(listed, params);
            const stories = wanted.map(({ story }) => story);
            const { phone, desktop } = yield* Effect.mapError(
              Effect.all(
                {
                  phone: pages.play({ address, size: 'phone', stories }),
                  desktop: pages.play({ address, size: 'desktop', stories }),
                },
                { concurrency: 'unbounded' },
              ),
              refuse,
            );
            const tested = wanted.map(({ id }, at) => ({
              id,
              why: problemAt({ phone: phone[at]!, desktop: desktop[at]! }),
            }));
            if (params.story === undefined)
              yield* sites.keepTested(
                site,
                Object.fromEntries(tested.map(({ id, why }) => [id, why])),
              );
            return testedText(tested);
          }),
        flows_record: ({ size, sound = false, ...params }) =>
          Effect.gen(function* () {
            if (params.flows === undefined && params.story === undefined)
              return yield* refuse({
                message: 'Say which flows to record: flows_list has them.',
              });
            const { at, site, address, listed } = yield* builtFor(params);
            const wanted = yield* asked(listed, params);
            const fileFor = (id: string) =>
              join(
                at.path,
                '.workbench/videos',
                `${[site.app, id, size, ...(sound ? ['sound'] : [])].join('-').replaceAll(/[^\w-]+/g, '-')}.mp4`,
              );
            const made = yield* Effect.forEach(
              wanted,
              ({ id, story }) =>
                videos
                  .record({
                    address,
                    file: fileFor(id),
                    story,
                    size,
                    hasSound: sound,
                    builtAt: site.builtAt,
                  })
                  .pipe(
                    Effect.mapError(refuse),
                    Effect.timeoutOption(LONGEST_RECORDING),
                    Effect.map(
                      Option.match({
                        onNone: () =>
                          `${id}\nStill recording. Ask again, the same, to wait for it.`,
                        onSome: (video) => `${id}\n${printedVideo(video)}`,
                      }),
                    ),
                  ),
              { concurrency: 'unbounded' },
            );
            return made.join('\n\n');
          }),
      };
    }),
  );

const asText = (one: string) => [{ type: 'text' as const, text: one }];

export const flowsTools = (options: { readonly devtools: string }) =>
  McpServer.toolkit(FlowsTools, {
    content: {
      flows_build: asText,
      flows_list: asText,
      flows_test: asText,
      flows_record: asText,
    },
  }).pipe(Layer.provide(handlers(options)));
