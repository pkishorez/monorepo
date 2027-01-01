import { Schema } from 'effect';
import {
  HttpApi,
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiSchema,
} from 'effect/http-api';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Authz } from '@kestack/auth-toolkit';

export const Can = Authz.Permissions({
  Todos: { read: 'See your todos', write: 'Add todos' },
});

export const Todo = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  addedWith: Schema.String,
  addedAt: Schema.String,
});

export const Title = Schema.Trim.check(Schema.isNonEmpty());

const NewTodo = Schema.Struct({ title: Title });

export const RPC_PATH = '/rpc';

export const LIVE_PATH = '/live';

export const TodosRpcs = RpcGroup.make(
  Rpc.make('About', { success: Schema.String }).pipe(Authz.public),
  Rpc.make('Watch', { success: Schema.Array(Todo), stream: true }).pipe(
    Authz.thirdParty(Can.Todos.read),
  ),
  Rpc.make('Add', { payload: NewTodo, success: Todo }).pipe(
    Authz.thirdParty(Can.Todos.write),
  ),
  Rpc.make('RemoveAll').pipe(Authz.ownApps),
);

export const TodosHttp = HttpApi.make('Todos').add(
  HttpApiGroup.make('todos').add(
    HttpApiEndpoint.get('list', '/todos', {
      success: Schema.Array(Todo),
    }).pipe(Authz.thirdParty(Can.Todos.read)),
    HttpApiEndpoint.post('add', '/todos', {
      payload: NewTodo,
      success: Todo,
    }).pipe(Authz.thirdParty(Can.Todos.write)),
    HttpApiEndpoint.delete('removeAll', '/todos', {
      success: HttpApiSchema.NoContent,
    }).pipe(Authz.ownApps),
  ),
);

export type Todo = typeof Todo.Type;
