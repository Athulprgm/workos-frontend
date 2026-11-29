/**
 * Work OS — Low-Latency Microphone AudioWorklet Processor
 *
 * Runs on a dedicated Web Audio rendering thread for stutter-free audio capture.
 * Buffers audio into smooth ~80ms chunks, computes RMS for UI/VAD, resamples to
 * 16kHz Linear PCM (Int16), and transfers the buffer to the main thread with zero-copy.
 */

class MicProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._buffer = [];
    // At sampleRate (e.g. 48000 Hz or 16000 Hz), chunk target is ~80ms
    // 48000 * 0.08 = 3840 samples; 16000 * 0.08 = 1280 samples
    this._chunkTargetSamples = Math.max(1024, Math.round(sampleRate * 0.08));
  }

  process(inputs) {
    const inputChannels = inputs[0];
    if (!inputChannels || inputChannels.length === 0 || !inputChannels[0]?.length) return true;

    const frameCount = inputChannels[0].length;
    const numChannels = inputChannels.length;
    if (numChannels === 1) {
      const ch0 = inputChannels[0];
      for (let i = 0; i < frameCount; i++) {
        this._buffer.push(ch0[i]);
      }
    } else {
      for (let i = 0; i < frameCount; i++) {
        let mixed = 0;
        for (let c = 0; c < numChannels; c++) {
          mixed += inputChannels[c]?.[i] || 0;
        }
        this._buffer.push(mixed / numChannels);
      }
    }

    if (this._buffer.length >= this._chunkTargetSamples) {
      const input = new Float32Array(this._buffer);
      this._buffer = [];

      // 1. Calculate RMS amplitude for speech level and VAD
      let sum = 0;
      const len = input.length;
      for (let i = 0; i < len; i++) {
        sum += input[i] * input[i];
      }
      const rms = Math.sqrt(sum / len);

      // 2. Resample to 16,000 Hz Linear PCM Int16
      let pcm16;
      if (sampleRate === 16000) {
        pcm16 = new Int16Array(len);
        for (let i = 0; i < len; i++) {
          const s = Math.max(-1, Math.min(1, input[i]));
          pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
        }
      } else {
        const ratio = sampleRate / 16000;
        const newLen = Math.round(len / ratio);
        pcm16 = new Int16Array(newLen);
        for (let i = 0; i < newLen; i++) {
          const srcPos = i * ratio;
          const idx = Math.floor(srcPos);
          const frac = srcPos - idx;
          const s0 = input[idx] || 0;
          const s1 = idx + 1 < len ? input[idx + 1] : s0;
          const s = Math.max(-1, Math.min(1, s0 + frac * (s1 - s0)));
          pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
        }
      }

      // 3. Post to main thread with transferable ArrayBuffer (zero memory copy)
      this.port.postMessage(
        {
          pcm: pcm16.buffer,
          rms: rms,
        },
        [pcm16.buffer]
      );
    }

    return true;
  }
}

registerProcessor('mic-processor', MicProcessor);
