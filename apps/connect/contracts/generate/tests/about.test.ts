import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { captureContract } from '@kestack/rpc-toolkit/snapshot';
import { describe, expect, it } from 'vitest';
import { About, AboutCall } from '../../about/index.ts';
import { refuseChangedAbout } from '../about.ts';
import { readContracts } from '../checkout.ts';

const NAME = 'cloud-server/for-launcher';
const Join = Rpc.make('Join', { success: Schema.String });

const withAbout = (fields: Schema.Struct.Fields) =>
  RpcGroup.make(Rpc.make('About', { success: Schema.Struct(fields) }));

const contract = (group: Parameters<typeof captureContract>[0]) => ({
  [NAME]: {
    address: '/rpc',
    calls: captureContract(group),
    deprecated: {},
    revisions: [],
  },
});

describe('About', () => {
  it('is the same in every contract', async () => {
    const here = await readContracts();
    expect(() => refuseChangedAbout(null, here)).not.toThrow();
  });

  it('lets every other call change', () => {
    expect(() =>
      refuseChangedAbout(
        contract(RpcGroup.make(AboutCall)),
        contract(RpcGroup.make(AboutCall, Join)),
      ),
    ).not.toThrow();
  });

  it.each([
    ['is removed', RpcGroup.make(Join)],
    ['loses a field', withAbout({ name: Schema.String })],
    [
      'gains an optional field',
      withAbout({ ...About.fields, icon: Schema.optionalKey(Schema.String) }),
    ],
  ])('is refused when it %s', (_, group) => {
    expect(() => refuseChangedAbout(null, contract(group))).toThrow(
      'About changed in cloud-server/for-launcher',
    );
  });

  it('is refused when the shared one no longer matches what is live', () => {
    expect(() =>
      refuseChangedAbout(
        contract(withAbout({ name: Schema.String })),
        contract(RpcGroup.make(AboutCall)),
      ),
    ).toThrow('About changed in cloud-server/for-launcher');
  });
});
