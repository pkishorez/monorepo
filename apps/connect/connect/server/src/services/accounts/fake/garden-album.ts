import type {
  Recording,
  RecordingEntry,
} from '@kestack/ai-toolkit/harness/claude/fake';

const A_MOMENT = { wait: 300 };

const PICTURE =
  'iVBORw0KGgoAAAANSUhEUgAAAAwAAAAICAIAAABChommAAAAkklEQVR42oXCOw4BURSA4bsriRDvn2EYhvF+hEg0pzrVqc4y7MAO7ECjVCotYZZgCffLF+7vMjo8PmV0eH7L6PD6ldEBJ3FSJ3Nyp3DWzs45Omfn6tyc0DK6Rt8YGmNjasyNpbEx9sbJuBihpjSUttJTBspImSgzZaGslK1yUEJFqAp1oSl0BIRESIVMyIVCWAt/dlGm+aBi2icAAAAASUVORK5CYII=';

const told = (
  type: 'assistant' | 'user',
  agent: string | null,
  content: object,
) =>
  ({
    message: {
      type,
      parent_tool_use_id: agent,
      message: { role: type, content: [content] },
    },
  }) as unknown as RecordingEntry;

const uses = (agent: string | null, id: string, name: string, input: object) =>
  told('assistant', agent, { type: 'tool_use', id, name, input });

const gets = (
  agent: string | null,
  id: string,
  content: object,
  isError = false,
) =>
  told('user', agent, {
    type: 'tool_result',
    tool_use_id: id,
    content: [content],
    is_error: isError,
  });

const words = (text: string) => ({ type: 'text', text });

const looksAt = (agent: string | null, id: string) => [
  uses(agent, id, 'Read', { file_path: `/Users/ada/Pictures/${id}.png` }),
  A_MOMENT,
  gets(agent, id, {
    type: 'image',
    source: { type: 'base64', media_type: 'image/png', data: PICTURE },
  }),
];

const asks = (agent: string | null, id: string, title: string) =>
  uses(agent, id, 'Agent', {
    description: title,
    prompt: `${title}, and say what you found.`,
    subagent_type: 'general-purpose',
  });

const SORTS = 'sorts-pictures';

const LIGHT = 'checks-light';

const begins: Recording = {
  name: 'garden-album-begins',
  entries: [
    ...looksAt(null, 'roses'),
    ...looksAt(null, 'pond'),
    asks(null, SORTS, 'Sort the pictures'),
    ...looksAt(SORTS, 'path'),
    asks(SORTS, LIGHT, 'Check the light'),
    ...looksAt(LIGHT, 'dawn'),
    uses(LIGHT, 'compares', 'Bash', { command: 'compare dawn.png noon.png' }),
  ],
};

const ends: Recording = {
  name: 'garden-album-ends',
  entries: [
    gets(LIGHT, 'compares', words('Dawn is softer.')),
    told('assistant', LIGHT, words('The light at dawn is the softest.')),
    gets(SORTS, LIGHT, words('The light at dawn is the softest.')),
    told('assistant', SORTS, words('The roses go first, then the pond.')),
    gets(null, SORTS, words('The roses go first, then the pond.')),
  ],
};

const PRINTS = 'prints-album';

const NO_PAPER = 'The printer has no paper.';

const fails: Recording = {
  name: 'garden-album-not-printed',
  entries: [
    asks(null, PRINTS, 'Print the album'),
    A_MOMENT,
    uses(PRINTS, 'sends-to-printer', 'Bash', { command: 'lp album.pdf' }),
    A_MOMENT,
    gets(PRINTS, 'sends-to-printer', words(NO_PAPER), true),
    gets(null, PRINTS, words(NO_PAPER), true),
  ],
};

export const gardenAlbum = [begins, ends, fails];
