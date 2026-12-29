import type { AnyAppContract } from '../app-contract/index.ts';
import type { Layer } from 'effect';
import type { ComponentType } from 'react';
import type { ReplicaStorage } from '@kestack/replica-toolkit';
import type { AppServers, Computers, Things } from './computers/index.ts';
import type { Files, Haptics, Screen, Updates } from './device/index.ts';

/** What an App's UI may use, all of it in the Layer `app` is given. */
export type AppUiServices =
  | Computers
  | AppServers
  | Files
  | Haptics
  | Screen
  | Things
  | Updates
  | ReplicaStorage;

export interface AppUiDefinition {
  readonly contract: AnyAppContract;
  readonly app: (sdk: Layer.Layer<AppUiServices>) => ComponentType;
}

export const defineAppUi = (definition: AppUiDefinition): AppUiDefinition =>
  definition;
