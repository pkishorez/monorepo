import { createInterface } from 'node:readline';

const send = (message) =>
  process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`);

const tools = [
  {
    name: 'pick_colour',
    description: 'Asks the person to pick a colour, then returns their pick.',
    inputSchema: { type: 'object', properties: {} },
  },
];

const waiting = new Map();
let next = 1;

const elicit = (id) => {
  const started = Date.now();
  const ask = `elicit-${next++}`;
  waiting.set(ask, (result) =>
    send({
      id,
      result: {
        content: [
          {
            type: 'text',
            text: `${JSON.stringify(result)} waited_ms=${Date.now() - started}`,
          },
        ],
      },
    }),
  );
  send({
    id: ask,
    method: 'elicitation/create',
    params: {
      mode: 'form',
      message: 'Pick a colour',
      requestedSchema: {
        type: 'object',
        properties: { colour: { type: 'string', enum: ['red', 'blue'] } },
        required: ['colour'],
      },
    },
  });
};

createInterface({ input: process.stdin }).on('line', (line) => {
  const message = JSON.parse(line);
  if (message.method === undefined) {
    waiting.get(message.id)?.(message.result ?? message.error);
    waiting.delete(message.id);
    return;
  }
  if (message.method === 'initialize')
    send({
      id: message.id,
      result: {
        protocolVersion: message.params.protocolVersion,
        capabilities: { tools: {} },
        serverInfo: { name: 'fixture', version: '1.0.0' },
      },
    });
  else if (message.method === 'tools/list')
    send({ id: message.id, result: { tools } });
  else if (message.method === 'tools/call') elicit(message.id);
  else if (message.id !== undefined) send({ id: message.id, result: {} });
});
