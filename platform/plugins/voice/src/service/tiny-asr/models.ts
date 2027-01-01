import { transaction } from '../shared/index.ts';

const SOURCE =
  'https://huggingface.co/TelegramMessenger/TinyASR/resolve/0b8ad96c026b90e3d47e20fa2b3d7b0c87a68239/models';
const FILES = { asr: 'en-ru-uk.tzf.gz', vad: 'silero_vad.onnx.gz' };
const SIZE = 35337796;

export async function models(onPreparing: (percent: number | null) => void) {
  let done = 0;
  const count = () =>
    new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
      transform(chunk, controller) {
        done += chunk.length;
        onPreparing(Math.min(99, Math.floor((done / SIZE) * 100)));
        controller.enqueue(chunk);
      },
    });
  const model = async (file: string) => {
    const url = `${SOURCE}/${file}`;
    const kept: unknown = await transaction('models', (s) => s.get(url));
    if (kept instanceof ArrayBuffer) return new Uint8Array(kept);
    const response = await fetch(url).catch(() => {
      throw new Error('The speech model could not be downloaded.');
    });
    if (!response.ok || !response.body)
      throw new Error(
        `The speech model could not be downloaded: ${response.status}.`,
      );
    const bytes = await new Response(
      response.body
        .pipeThrough(count())
        .pipeThrough(new DecompressionStream('gzip')),
    ).arrayBuffer();
    await transaction('models', (s) => s.put(bytes, url), 'readwrite');
    return new Uint8Array(bytes);
  };
  const [asr, vad] = await Promise.all([model(FILES.asr), model(FILES.vad)]);
  onPreparing(null);
  return { asr, vad };
}
