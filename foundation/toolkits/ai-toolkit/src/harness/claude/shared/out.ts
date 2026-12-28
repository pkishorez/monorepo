import { Data } from 'effect';
import type {
  Out as ContractOut,
  Own as ContractOwn,
} from '../contract/index.js';

export type Out = ContractOut;

export const Out = Data.taggedEnum<Out>();

export type Own = ContractOwn;

export const Own = Data.taggedEnum<Own>();
