const SERVICE = 'https://openrouter.ai/api/v1/audio/speech';
const MODEL = 'google/gemini-3.8-flash-tts';
const VOICE = 'Enceladus';
const HOW =
  'A soothing, gentle voice, like someone explaining to a friend on a quiet evening. Soft, low and close to the microphone. A calm but easy, natural pace, never dragging. A clear pause between paragraphs. Warm and steady, every word clear. No excitement, no acting, no whisper. Never an advert, never a newsreader.';
const SOUNDS = [['std-toolkit', 'S.T.D. toolkit']] as const;

const asHeard = (says: string) =>
  SOUNDS.reduce(
    (text, [written, heard]) => text.replaceAll(written, heard),
    says,
  );

export const speak = async (sentences: readonly string[]): Promise<Buffer> => {
  const key = process.env['OPENROUTER_API_KEY'];
  if (!key) throw new Error('OPENROUTER_API_KEY is not set.');
  const answer = await fetch(SERVICE, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${key}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: MODEL,
      voice: VOICE,
      instructions: HOW,
      response_format: 'wav',
      input: sentences.map(asHeard).join('\n\n'),
    }),
  });
  if (!answer.ok)
    throw new Error(`The voice service answered ${answer.status}.`);
  return Buffer.from(await answer.arrayBuffer());
};
