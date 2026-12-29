const MODEL = 'google/gemini-3.8-flash-tts';
const STORYTELLER =
  'Soothing, warm and gentle, close to the microphone, like a quiet morning. Slow and unhurried, with a soft breath and a real pause between sentences. Natural and human, never like an advert, never like a news reader.';

export const speakWithGemini = async (voice: string, input: string) => {
  const key = process.env['OPENROUTER_API_KEY'];
  if (!key) throw new Error('Put OPENROUTER_API_KEY in apps/films/.env first');
  const answer = await fetch('https://openrouter.ai/api/v1/audio/speech', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${key}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: MODEL,
      voice,
      input,
      instructions: STORYTELLER,
      response_format: 'wav',
    }),
  });
  if (!answer.ok)
    throw new Error(`${voice}: ${answer.status} ${await answer.text()}`);
  return new Uint8Array(await answer.arrayBuffer());
};
