declare module 'sherpa-onnx-node' {
  interface OfflineRecognizerConfig {
    readonly featConfig: {
      readonly sampleRate: number;
      readonly featureDim: number;
    };
    readonly modelConfig: {
      readonly transducer: {
        readonly encoder: string;
        readonly decoder: string;
        readonly joiner: string;
      };
      readonly tokens: string;
      readonly modelType: string;
      readonly numThreads: number;
      readonly provider: string;
      readonly debug: number;
    };
  }

  interface OfflineStream {
    acceptWaveform(wave: {
      readonly samples: Float32Array;
      readonly sampleRate: number;
    }): void;
  }

  interface OfflineRecognizerResult {
    readonly text: string;
    readonly tokens: ReadonlyArray<string>;
    readonly timestamps: ReadonlyArray<number>;
    readonly durations: ReadonlyArray<number>;
  }

  interface OfflineRecognizer {
    createStream(): OfflineStream;
    decodeAsync(stream: OfflineStream): Promise<OfflineRecognizerResult>;
  }

  const sherpa: {
    readonly OfflineRecognizer: {
      createAsync(config: OfflineRecognizerConfig): Promise<OfflineRecognizer>;
    };
  };
  export = sherpa;
}
