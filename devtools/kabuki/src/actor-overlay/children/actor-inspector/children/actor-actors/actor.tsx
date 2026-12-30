import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Instance, InstanceView } from './children/actor-instance/index.ts';
import { hearOutline, mark, pickOnPage } from './effects.ts';
import { ActorsShape } from './shape.ts';
import { placeOf } from './shared/index.ts';
import { Body } from './view/index.ts';

export const Actors = ActorsShape.build({
  init: () => ({
    model: { root: null, at: null, marked: null, turned: [] },
    state: { _tag: 'Browsing' },
  }),
  on: {
    Heard: ({ root }, { model }) => ({
      model: {
        root,
        marked: placeOf(root, model.marked) ? model.marked : null,
        at: placeOf(root, model.at) ? model.at : null,
      },
    }),
    Opened: ({ address }) => ({ model: { at: address } }),
    Closed: () => ({ model: { at: null } }),
    Located: ({ address }) => ({
      model: { marked: address },
      emit: { _tag: 'Located' },
    }),
    Cleared: () => ({ model: { marked: null } }),
    Turned: ({ id }, { model }) => ({
      model: {
        turned: model.turned.includes(id)
          ? model.turned.filter((each) => each !== id)
          : [...model.turned, id],
      },
    }),
    FellAsleep: () => ({
      state: { _tag: 'Browsing' },
      model: { marked: null },
    }),
  },
  workers: {
    sleep: {
      while: ({ props }) => !props.awake,
      run: (self) => self.send({ _tag: 'FellAsleep' }),
    },
    outline: { run: hearOutline },
    mark: {
      each: ({ model }) => (model.marked === null ? [] : [model.marked]),
      run: mark,
    },
  },
  children: {
    instance: Actor.child(Instance, {
      while: ({ model }) => model.at !== null,
      props: ({ model, props }) => ({
        address: model.at ?? '',
        wide: props.wide,
      }),
    }),
  },
  states: {
    Browsing: {
      on: {
        PickStarted: () => ({
          state: { _tag: 'Picking' },
          emit: { _tag: 'Picking' },
        }),
      },
    },
    Picking: {
      on: {
        Picked: ({ address }, { model }) => ({
          state: { _tag: 'Browsing' },
          model: { at: address ?? model.at },
          emit: { _tag: 'Picked' },
        }),
        PickStopped: () => ({
          state: { _tag: 'Browsing' },
          emit: { _tag: 'Picked' },
        }),
      },
      workers: { pick: { run: pickOnPage } },
    },
  },
});

export const ActorsView = View.make(Actors, (self) => (
  <Body
    {...self}
    instance={
      self.children.instance === undefined ? null : (
        <InstanceView instance={self.children.instance} />
      )
    }
  />
));
