import { expectTypeOf } from 'vitest';
import { FakeWorld, Locator, Scene, Step } from '../../index.ts';
import type {
  Check,
  ClickStep,
  Isolated,
  ListedScene,
  PropsStep,
  Report,
  TypeStep,
} from '../../types.ts';
import { accounts } from '../app.ts';
import { desk, mac, office } from './app.ts';
import type { DeskLive, MacLive } from './app.ts';

const online = mac.isolated('Online', {
  input: { name: 'mac' },
  props: { online: true },
});
expectTypeOf(online).toEqualTypeOf<Isolated<typeof MacLive>>();
expectTypeOf(desk.isolated('With one Mac', {})).toEqualTypeOf<
  Isolated<typeof DeskLive>
>();
expectTypeOf(mac.props({ online: false })).toEqualTypeOf<PropsStep>();
expectTypeOf(Step.click(Locator.text('Remove'))).toEqualTypeOf<ClickStep>();
expectTypeOf(Step.type(Locator.label('Name'), 'pc')).toEqualTypeOf<TypeStep>();
expectTypeOf(Locator.role('button').disabled()).toEqualTypeOf<Check>();
expectTypeOf<ListedScene['kind']>().toEqualTypeOf<'app' | 'isolated'>();
expectTypeOf<Report['kind']>().toEqualTypeOf<'app' | 'isolated'>();
expectTypeOf(Scene.list).parameter(0).toExtend<{ scenes: unknown }>();

// @ts-expect-error a Mac is mounted with its Input
mac.isolated('Online', { props: { online: true } });
// @ts-expect-error a Mac is mounted with its Props
mac.isolated('Online', { input: { name: 'mac' } });
mac.isolated('Online', {
  input: { name: 'mac' },
  // @ts-expect-error its Props as its Actor declares them
  props: { online: 'yes' },
});
mac.isolated('Online', {
  input: { name: 'mac' },
  props: { online: true },
  // @ts-expect-error an isolated Scene's steps run before its Actor starts: controls alone
  steps: [mac.send({ _tag: 'RemoveAsked' })],
});
// @ts-expect-error its Props as its Actor declares them
mac.props({ online: 'yes' });

mac('is removed', {
  steps: [Step.click(Locator.role('button', { name: 'Remove' }))],
  see: [
    Locator.text('Gone'),
    Locator.role('status').hasText('Ada'),
    Locator.label('Name').hasValue('mac'),
    Locator.role('button').absent(),
  ],
  emitted: [{ _tag: 'Removed', name: 'mac' }],
});
mac('is removed', {
  // @ts-expect-error a Mac Emits no `Gone`
  emitted: [{ _tag: 'Gone' }],
});
mac('is removed', {
  // @ts-expect-error `see` takes Locators and their checks
  see: ['Gone'],
});

FakeWorld.make([accounts], {
  scenes: [
    // @ts-expect-error the root mounted alone is the app: it opens
    office.isolated('alone', {}),
  ],
});
