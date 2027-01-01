import { Schema } from 'effect';

export const Tab = Schema.Literals(['actors', 'console']);

export type Tab = typeof Tab.Type;
