import type {
  DeclaredOperations,
  Defined,
  Held,
  IsSingle,
  ModelInit,
  Only,
  Operations,
  Read,
  Rules,
  Self,
  ValueOf,
  Workers,
} from './actor/index.ts';

export type {
  ActorType,
  Answers,
  AnyActor,
  BlueprintLevel,
  BlueprintRead,
  DataEntry,
  DefinedOf,
  Held,
  Level,
  OperationSelf,
  OperationsAsked,
  Self,
  Single,
  Slot,
  Worker,
} from './actor/index.ts';
export type {
  Asked,
  BeforeAfter,
  Change,
  DataSetEntry,
  Entry,
  From,
  Instance,
  Kept,
  MessageEntry,
  SavedSnapshot,
  Tried,
  WantedWorker,
  Whole,
} from './snapshot/index.ts';
export type {
  CommandStatus,
  InstanceWork,
  LiveInstance,
  Needs,
  ProvideStatus,
  ReadStatus,
  RuntimeOptions,
  Sent,
  Work,
  WorkerStatus,
  WorkFailure,
} from './runtime/index.ts';
export type { HistoryEntry, SavedHistory } from './history/index.ts';

type Parts<S> =
  S extends Defined<
    any,
    infer Input,
    infer Props,
    infer Model,
    infer State,
    infer Msg,
    infer R,
    infer Emits,
    infer Qs extends DeclaredOperations,
    infer D
  >
    ? {
        input: Input;
        props: Props;
        model: Model;
        state: State;
        message: Msg;
        requires: R;
        emits: Emits;
        operations: Qs;
        data: D;
      }
    : never;

/** Its `init`: the first Model, and State when it has more than one, from its Input. */
export type InitOf<S> =
  IsSingle<Parts<S>['state']> extends true
    ? (input: Parts<S>['input']) => ModelInit<Parts<S>['model']>
    : (
        input: Parts<S>['input'],
      ) => { readonly state: Parts<S>['state'] } & ModelInit<Parts<S>['model']>;

/** Its Updates, `on`: one per Message it answers at the top of `build`, or in State `T`'s block when given. */
export type UpdatesOf<
  S,
  T extends Parts<S>['state']['_tag'] = Parts<S>['state']['_tag'],
> = Rules<
  Parts<S>['model'],
  Only<Parts<S>['state'], T>,
  Parts<S>['props'],
  Parts<S>['message'],
  Parts<S>['requires'],
  IsSingle<Parts<S>['state']> extends true ? never : Parts<S>['state'],
  Parts<S>['emits'],
  Parts<S>['data']
>;

/** Its Workers by name, at the top of `build`, or in State `T`'s block when given. */
export type WorkersOf<
  S,
  T extends Parts<S>['state']['_tag'] = Parts<S>['state']['_tag'],
> = Workers<
  Parts<S>['model'],
  Only<Parts<S>['state'], T>,
  Parts<S>['message'],
  Parts<S>['requires'],
  Parts<S>['props'],
  Parts<S>['data']
>;

/** Its `data` reads by name, at the top of `build`. */
export type DataOf<S> = {
  readonly [K in keyof Parts<S>['data']]: Read<
    Parts<S>['model'],
    Parts<S>['state'],
    Parts<S>['props'],
    ValueOf<Parts<S>['data'][K]>,
    Parts<S>['requires']
  >;
};

/** Its answers to the Operations it declares, by name: only the top of `build` answers any. */
export type OperationsOf<S> = Operations<
  Parts<S>['model'],
  Parts<S>['state'],
  Parts<S>['message'],
  Parts<S>['requires'],
  Parts<S>['props'],
  Parts<S>['operations'],
  Parts<S>['data']
>;

/** What its Workers and Provides hold of an Instance, in State `T` when given. */
export type SelfOf<
  S,
  T extends Parts<S>['state']['_tag'] = Parts<S>['state']['_tag'],
> = Self<
  Parts<S>['model'],
  Only<Parts<S>['state'], T>,
  Parts<S>['message'],
  Parts<S>['props'],
  Parts<S>['data']
>;

/**
 * What an Instance of it holds, in State `T` when given: its Model, State,
 * Props and data, what a selector reads.
 */
export type InstanceOf<
  S,
  T extends Parts<S>['state']['_tag'] = Parts<S>['state']['_tag'],
> = Held<
  Parts<S>['model'],
  Only<Parts<S>['state'], T>,
  Parts<S>['props'],
  Parts<S>['data']
>;
