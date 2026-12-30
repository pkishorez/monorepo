import { env, pipeline } from '@huggingface/transformers';
import wasm from '../../node_modules/@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.wasm?url';
import loader from '../../node_modules/@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.mjs?url';

env.allowLocalModels = false;
if (env.backends.onnx.wasm) {
  env.backends.onnx.wasm.numThreads = 1;
  env.backends.onnx.wasm.wasmPaths = {
    wasm: new URL(wasm, self.location.href).href,
    mjs: new URL(loader, self.location.href).href,
  };
}
const load = () =>
  pipeline('automatic-speech-recognition', 'Xenova/whisper-tiny.en', {
    dtype: 'q8',
    device: 'wasm',
    progress_callback: (event) => {
      if (event.status === 'progress')
        self.postMessage({ progress: Math.floor(event.progress) });
    },
  });
let model: ReturnType<typeof load> | undefined;
self.onmessage = async ({ data }: MessageEvent<Int16Array>) => {
  try {
    model ??= load();
    const recognize = await model;
    self.postMessage({ progress: 100 });
    const result = await recognize(
      Float32Array.from(data, (n) => n / 32768),
      { return_timestamps: 'word' },
    );
    const output = Array.isArray(result) ? result[0] : result;
    if (!output?.chunks) throw new Error('No word timing available');
    self.postMessage({ chunks: output.chunks });
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
