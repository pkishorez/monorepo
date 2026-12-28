import { Data } from 'effect';
import type { Out as Contract, Own as ContractOwn } from '../contract/index.js';

export type Out = Contract;

export const Out = Data.taggedEnum<Out>();

export type Own = ContractOwn;

export const Own = Data.taggedEnum<Own>();
