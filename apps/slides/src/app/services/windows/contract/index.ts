import { Context } from 'effect';
import type { Effect, Stream } from 'effect';

export class Windows extends Context.Service<Windows, WindowsService>()(
  'Slides/service/Windows',
) {}

export interface StageChoice {
  readonly id: string | null;
  readonly label: string;
}

export interface StageMenu {
  readonly onTop: boolean;
  readonly follow: boolean;
  readonly showing: string | null;
  readonly choices: ReadonlyArray<StageChoice>;
}

export type StagePick =
  | 'onTop'
  | 'follow'
  | 'hide'
  | 'end'
  | { readonly show: string | null };

export interface Size {
  readonly width: number;
  readonly height: number;
}

export interface WindowsService {
  readonly openControl: (deck: string | null) => Effect.Effect<void>;
  readonly openStage: (deck: string | null) => Effect.Effect<void>;
  readonly closeStage: Effect.Effect<void>;
  readonly fitStage: (size: Size) => Effect.Effect<void>;
  readonly moveStage: (point: {
    readonly x: number;
    readonly y: number;
  }) => Effect.Effect<void>;
  readonly openLibrary: Effect.Effect<void>;
  readonly pinStage: (onTop: boolean) => Effect.Effect<void>;
  readonly showStage: (visible: boolean) => Effect.Effect<void>;
  readonly stageOpen: Stream.Stream<boolean>;
  readonly describeStage: (menu: StageMenu) => Effect.Effect<void>;
  readonly stagePicks: Stream.Stream<StagePick>;
}
