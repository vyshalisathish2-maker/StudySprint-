import type { FocusAmbienceId } from '../types/study';

interface ChannelRuntime {
  source: AudioBufferSourceNode;
  lfo?: OscillatorNode;
  lfoGain?: GainNode;
  masterGain: GainNode;
  extraNodes: AudioNode[];
}

function createCrossfadedBuffer(
  ctx: AudioContext,
  durationSec: number,
  generator: (sampleIndex: number, totalSamples: number, channel: number) => number
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const totalSamples = Math.floor(sampleRate * durationSec);
  const fadeSamples = Math.floor(sampleRate * 0.45);
  const buffer = ctx.createBuffer(2, totalSamples, sampleRate);

  for (let ch = 0; ch < 2; ch += 1) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < totalSamples; i += 1) {
      data[i] = generator(i, totalSamples, ch);
    }

    // Seamless crossfade across loop seam to eliminate loop clicks
    for (let i = 0; i < fadeSamples; i += 1) {
      const t = i / fadeSamples;
      const tailIdx = totalSamples - fadeSamples + i;
      const head = data[i];
      const tail = data[tailIdx];
      data[i] = head * t + tail * (1 - t);
    }
  }

  return buffer;
}

function buildRainBuffer(ctx: AudioContext): AudioBuffer {
  const state = [
    { b0: 0, b1: 0, b2: 0, b3: 0, b4: 0, b5: 0, b6: 0 },
    { b0: 0, b1: 0, b2: 0, b3: 0, b4: 0, b5: 0, b6: 0 },
  ];

  return createCrossfadedBuffer(ctx, 10, (_i, _n, ch) => {
    const s = state[ch];
    const white = Math.random() * 2 - 1;
    s.b0 = 0.99886 * s.b0 + white * 0.0555179;
    s.b1 = 0.99332 * s.b1 + white * 0.0750759;
    s.b2 = 0.96900 * s.b2 + white * 0.1538520;
    s.b3 = 0.86650 * s.b3 + white * 0.3104856;
    s.b4 = 0.55000 * s.b4 + white * 0.5329522;
    s.b5 = -0.7616 * s.b5 - white * 0.0168980;
    const pink = (s.b0 + s.b1 + s.b2 + s.b3 + s.b4 + s.b5 + s.b6 + white * 0.5362) * 0.055;
    s.b6 = white * 0.115926;
    return Math.max(-0.95, Math.min(0.95, pink));
  });
}

function buildLibraryBuffer(ctx: AudioContext): AudioBuffer {
  const lastOut = [0, 0];
  return createCrossfadedBuffer(ctx, 10, (_i, _n, ch) => {
    const white = Math.random() * 2 - 1;
    lastOut[ch] = (lastOut[ch] + 0.022 * white) / 1.022;
    // Blend warm brown room tone with faint air circulation texture
    const sample = lastOut[ch] * 2.6 + white * 0.015;
    return Math.max(-0.95, Math.min(0.95, sample));
  });
}

function buildSoftWhiteNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const prev = [0, 0];
  return createCrossfadedBuffer(ctx, 8, (_i, _n, ch) => {
    const white = Math.random() * 2 - 1;
    // One-pole gentle smoothing keeps consistent white noise comfortable for study
    prev[ch] = prev[ch] * 0.32 + white * 0.68;
    return prev[ch] * 0.28;
  });
}

class FocusAudioEngine {
  private ctx: AudioContext | null = null;
  private buffers: Partial<Record<FocusAmbienceId, AudioBuffer>> = {};
  private activeChannels: Partial<Record<FocusAmbienceId, ChannelRuntime>> = {};

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getBuffer(ctx: AudioContext, id: FocusAmbienceId): AudioBuffer {
    const cached = this.buffers[id];
    if (cached) return cached;
    const created =
      id === 'rain'
        ? buildRainBuffer(ctx)
        : id === 'library'
        ? buildLibraryBuffer(ctx)
        : buildSoftWhiteNoiseBuffer(ctx);
    this.buffers[id] = created;
    return created;
  }

  startChannel(id: FocusAmbienceId, volume: number): boolean {
    try {
      const ctx = this.ensureContext();
      if (!ctx) return false;

      if (this.activeChannels[id]) {
        this.setChannelVolume(id, volume);
        return true;
      }

      const source = ctx.createBufferSource();
      source.buffer = this.getBuffer(ctx, id);
      source.loop = true;

      const masterGain = ctx.createGain();
      const safeVol = Math.max(0, Math.min(1, volume));
      masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      masterGain.gain.linearRampToValueAtTime(
        safeVol * this.getBaseGainScale(id),
        ctx.currentTime + 0.25
      );
      masterGain.connect(ctx.destination);

      const extraNodes: AudioNode[] = [];
      let lfo: OscillatorNode | undefined;
      let lfoGain: GainNode | undefined;

      if (id === 'rain') {
        const lowpass = ctx.createBiquadFilter();
        lowpass.type = 'lowpass';
        lowpass.frequency.setValueAtTime(1650, ctx.currentTime);
        lowpass.Q.setValueAtTime(0.5, ctx.currentTime);

        const highpass = ctx.createBiquadFilter();
        highpass.type = 'highpass';
        highpass.frequency.setValueAtTime(110, ctx.currentTime);

        const swellGain = ctx.createGain();
        swellGain.gain.setValueAtTime(0.88, ctx.currentTime);

        lfo = ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(0.07, ctx.currentTime);
        lfoGain = ctx.createGain();
        lfoGain.gain.setValueAtTime(0.11, ctx.currentTime);
        lfo.connect(lfoGain);
        lfoGain.connect(swellGain.gain);
        lfo.start();

        source.connect(highpass);
        highpass.connect(lowpass);
        lowpass.connect(swellGain);
        swellGain.connect(masterGain);

        extraNodes.push(highpass, lowpass, swellGain);
      } else if (id === 'library') {
        const warmLowpass = ctx.createBiquadFilter();
        warmLowpass.type = 'lowpass';
        warmLowpass.frequency.setValueAtTime(340, ctx.currentTime);
        warmLowpass.Q.setValueAtTime(0.65, ctx.currentTime);

        const airBand = ctx.createBiquadFilter();
        airBand.type = 'bandpass';
        airBand.frequency.setValueAtTime(520, ctx.currentTime);
        airBand.Q.setValueAtTime(0.8, ctx.currentTime);

        const airGain = ctx.createGain();
        airGain.gain.setValueAtTime(0.1, ctx.currentTime);

        source.connect(warmLowpass);
        warmLowpass.connect(masterGain);
        source.connect(airBand);
        airBand.connect(airGain);
        airGain.connect(masterGain);

        extraNodes.push(warmLowpass, airBand, airGain);
      } else {
        const softLowpass = ctx.createBiquadFilter();
        softLowpass.type = 'lowpass';
        softLowpass.frequency.setValueAtTime(3400, ctx.currentTime);
        softLowpass.Q.setValueAtTime(0.5, ctx.currentTime);

        const gentleHighpass = ctx.createBiquadFilter();
        gentleHighpass.type = 'highpass';
        gentleHighpass.frequency.setValueAtTime(90, ctx.currentTime);

        source.connect(gentleHighpass);
        gentleHighpass.connect(softLowpass);
        softLowpass.connect(masterGain);

        extraNodes.push(gentleHighpass, softLowpass);
      }

      source.start();
      this.activeChannels[id] = {
        source,
        lfo,
        lfoGain,
        masterGain,
        extraNodes,
      };
      return true;
    } catch {
      return false;
    }
  }

  private getBaseGainScale(id: FocusAmbienceId): number {
    if (id === 'rain') return 0.72;
    if (id === 'library') return 0.85;
    return 0.55;
  }

  setChannelVolume(id: FocusAmbienceId, volume: number): void {
    const channel = this.activeChannels[id];
    const ctx = this.ctx;
    if (!channel || !ctx) return;

    const safeVol = Math.max(0, Math.min(1, volume));
    channel.masterGain.gain.setTargetAtTime(
      safeVol * this.getBaseGainScale(id),
      ctx.currentTime,
      0.06
    );
  }

  stopChannel(id: FocusAmbienceId): void {
    const channel = this.activeChannels[id];
    const ctx = this.ctx;
    if (!channel) return;
    delete this.activeChannels[id];

    try {
      if (ctx) {
        const now = ctx.currentTime;
        channel.masterGain.gain.cancelScheduledValues(now);
        channel.masterGain.gain.setValueAtTime(channel.masterGain.gain.value, now);
        channel.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.16);
      }
      setTimeout(() => {
        try {
          channel.source.stop();
          channel.source.disconnect();
          channel.lfo?.stop();
          channel.lfo?.disconnect();
          channel.lfoGain?.disconnect();
          channel.masterGain.disconnect();
          for (const node of channel.extraNodes) {
            node.disconnect();
          }
        } catch {
          // Ignore teardown errors
        }
      }, 180);
    } catch {
      // Ignore audio stop errors
    }
  }

  stopAll(): void {
    (['rain', 'library', 'white_noise'] as FocusAmbienceId[]).forEach((id) => {
      this.stopChannel(id);
    });
  }

  playCompletionChime(): void {
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      const freqs = [528, 660];
      freqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.18);

        gain.gain.setValueAtTime(0.0001, now + idx * 0.18);
        gain.gain.linearRampToValueAtTime(0.11, now + idx * 0.18 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.18 + 1.4);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.18);
        osc.stop(now + idx * 0.18 + 1.45);
      });
    } catch {
      // Audio playback optional
    }
  }
}

export const focusAudioEngine = new FocusAudioEngine();
