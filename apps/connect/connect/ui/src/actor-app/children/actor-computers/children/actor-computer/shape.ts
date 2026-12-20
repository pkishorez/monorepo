import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Hello } from '../../../../../replica/index.ts';

export const ComputerShape = Actor.define('Computer', {
  description: 'One Computer that is online: says hello to its Connect server',
  requires: [Hello],
  input: { name: Schema.String },
  props: { address: Schema.String, key: Schema.String },
  model: { name: Schema.String },
  data: { hello: Hello.data },
});
