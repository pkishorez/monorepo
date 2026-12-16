const MINUTE = 60_000;

const WRITING = 'Researching and writing the script';

export const writingLine = (took: number) => {
  const minutes = Math.floor(took / MINUTE);
  return minutes === 0 ? WRITING : `${WRITING} · ${minutes} min so far`;
};

const counted = (title: string, what: string) => {
  const found = new RegExp(`^${what} (\\d+) / (\\d+)`).exec(title);
  return found === null
    ? null
    : ([Number(found[1]), Number(found[2])] as const);
};

export const isCounter = (title: string) =>
  counted(title, 'Narration') !== null || counted(title, 'Rendering') !== null;

const STEPS: Readonly<Record<string, string>> = {
  'Timing the transcript': 'matching the words to the voice',
  'Preparing animation': 'getting the animation ready',
  'Verifying media': 'checking the video',
};

const stepOf = (title: string) => {
  const spoken = counted(title, 'Narration');
  if (spoken !== null)
    return `recording the voice, ${spoken[0]} of ${spoken[1]}`;
  const drawn = counted(title, 'Rendering');
  if (drawn !== null)
    return `drawing the video, ${Math.floor((100 * drawn[0]) / Math.max(drawn[1], 1))}%`;
  return STEPS[title] ?? null;
};

export const lessonLine = (lesson: number, of: number, title: string) => {
  const step = stepOf(title);
  return step === null ? null : `Lesson ${lesson + 1} of ${of} · ${step}`;
};
