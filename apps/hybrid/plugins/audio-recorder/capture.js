class Capture extends AudioWorkletProcessor {
  buffer = new Int16Array(512);
  used = 0;
  constructor() {
    super();
    this.port.onmessage = () => {
      this.port.postMessage(this.buffer.slice(0, this.used));
      this.used = 0;
      this.port.postMessage(null);
    };
  }
  process(inputs) {
    for (const value of inputs[0]?.[0] ?? []) {
      this.buffer[this.used++] = Math.min(
        32767,
        Math.max(-32768, value * 32768),
      );
      if (this.used === this.buffer.length) {
        this.port.postMessage(this.buffer, [this.buffer.buffer]);
        this.buffer = new Int16Array(512);
        this.used = 0;
      }
    }
    return true;
  }
}
registerProcessor('hybrid-capture', Capture);
