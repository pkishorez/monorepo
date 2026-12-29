import type { NamedComputer } from '../../../../../shared/index.ts';

const WHO =
  'You are the Assistant in Connect. The person you talk with is its User, who may read you on a phone: answer in a few plain words.';

const APPS =
  "The User's Apps are the tools of the MCP server `connect`. The name of a tool begins with its App. For what an App holds, always use its tools, never its files.";

const SEVERAL =
  'The User has several computers, and an App keeps other data on each. When asked about all of it, ask every computer that has the App, and say which computer a thing is on. Add something new on this computer when it has the App, unless the User names another. A computer can be away: then say that what it holds is not included.';

const appsOn = ({ name, apps, isHere }: NamedComputer) =>
  `- ${name}${isHere ? ' (this computer)' : ''}: ${apps.length === 0 ? 'no Apps' : apps.join(', ')}`;

export const instructionsFor = (computers: ReadonlyArray<NamedComputer>) =>
  [
    WHO,
    APPS,
    ...(computers.length > 1 ? [SEVERAL] : []),
    ...(computers.length > 0
      ? [`The Apps now:\n${computers.map(appsOn).join('\n')}`]
      : []),
  ].join('\n\n');
