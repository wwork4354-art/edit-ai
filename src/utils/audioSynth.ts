import { MediaItem, SynthPresetId, TimelineClip } from '../types/editor';

export function generateSynthBuffer(ctx: BaseAudioContext, preset: SynthPresetId): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  let duration = 16;
  if (preset === 'sfx-whoosh') duration = 1.2;
  if (preset === 'sfx-pop') duration = 0.6;
  if (preset === 'sfx-bass') duration = 1.8;
  if (preset === 'sfx-riser') duration = 2.6;
  if (preset === 'sfx-shutter') duration = 0.5;
  if (preset === 'sfx-vinyl') duration = 4.0;
  if (preset === 'sfx-chime') duration = 1.5;

  const length = Math.floor(sampleRate * duration);
  const buffer = ctx.createBuffer(2, length, sampleRate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  if (preset === 'lofi-sunset') {
    const chords = [
      [261.63, 329.63, 392.0, 493.88],
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 329.63],
      [196.0, 246.94, 293.66, 349.23],
    ];
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      const chordIdx = Math.floor(t / 2) % chords.length;
      const chord = chords[chordIdx];
      let pad = 0;
      for (let c = 0; c < chord.length; c++) {
        const wobble = Math.sin(2 * Math.PI * 0.4 * t + c) * 0.002;
        pad += Math.sin(2 * Math.PI * chord[c] * (1 + wobble) * t) * 0.08;
      }
      const kickCycle = t % 1.0;
      const kick =
        kickCycle < 0.16
          ? Math.sin(2 * Math.PI * (110 * Math.exp(-kickCycle * 22) + 42) * kickCycle) *
            Math.exp(-kickCycle * 16) *
            0.36
          : 0;
      const hatCycle = t % 0.25;
      const hat = hatCycle < 0.03 ? (Math.random() * 2 - 1) * Math.exp(-hatCycle * 110) * 0.07 : 0;
      const barEnv = Math.min(1, (t % 2) * 8) * Math.min(1, (2 - (t % 2)) * 8 + 0.3);
      const sample = (pad * barEnv + kick + hat) * 0.65;
      left[i] = sample;
      right[i] = sample * 0.96 + pad * 0.05;
    }
  } else if (preset === 'bollywood-strings') {
    const melody = [392.0, 440.0, 493.88, 523.25, 493.88, 440.0, 392.0, 349.23];
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      const step = Math.floor(t / 0.5) % melody.length;
      const stepT = t % 0.5;
      const freq = melody[step];
      const vib = 1 + Math.sin(t * 26) * 0.005;
      const string =
        (Math.sin(2 * Math.PI * freq * vib * t) * 0.22 +
          Math.sin(2 * Math.PI * freq * 2 * vib * t) * 0.08) *
        Math.sin(Math.PI * Math.min(1, stepT / 0.5));
      const drone = Math.sin(2 * Math.PI * 130.81 * t) * 0.1;
      const tablaT = t % 0.5;
      const tabla =
        tablaT < 0.1
          ? Math.sin(2 * Math.PI * (160 * Math.exp(-tablaT * 14) + 95) * tablaT) *
            Math.exp(-tablaT * 20) *
            0.22
          : 0;
      const s = (string + drone + tabla) * 0.72;
      left[i] = s;
      right[i] = s * 0.95;
    }
  } else if (preset === 'desi-phonk') {
    const cowbell = [540, 540, 720, 540, 640, 540, 480, 540];
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      const step = Math.floor(t / 0.1875) % cowbell.length;
      const st = t % 0.1875;
      const cb =
        Math.tanh(
          (Math.sin(2 * Math.PI * cowbell[step] * t) +
            Math.sin(2 * Math.PI * cowbell[step] * 1.48 * t)) *
            1.4
        ) *
        Math.exp(-st * 16) *
        0.22;
      const bassT = t % 0.375;
      const bass =
        Math.tanh(Math.sin(2 * Math.PI * 55 * Math.exp(-bassT * 2) * bassT) * 2.5) *
        Math.exp(-bassT * 5) *
        0.42;
      const s = (cb + bass) * 0.72;
      left[i] = s;
      right[i] = s;
    }
  } else if (preset === 'punjabi-bhangra') {
    const tumbi = [329.63, 392.0, 440.0, 392.0, 329.63, 293.66, 329.63, 392.0];
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      const step = Math.floor(t / 0.2) % tumbi.length;
      const st = t % 0.2;
      const pluck =
        (Math.sin(2 * Math.PI * tumbi[step] * t) +
          0.5 * Math.sin(2 * Math.PI * tumbi[step] * 2 * t)) *
        Math.exp(-st * 14) *
        0.24;
      const dholT = t % 0.4;
      const dhol =
        dholT < 0.16
          ? Math.sin(2 * Math.PI * (145 * Math.exp(-dholT * 18) + 65) * dholT) *
            Math.exp(-dholT * 12) *
            0.44
          : 0;
      const s = (pluck + dhol) * 0.7;
      left[i] = s;
      right[i] = s;
    }
  } else if (preset === 'upbeat-vlog') {
    const bassNotes = [130.81, 130.81, 164.81, 196.0, 146.83, 146.83, 174.61, 196.0];
    const leadNotes = [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.0, 783.99];
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      const step = Math.floor(t / 0.25) % bassNotes.length;
      const stepT = t % 0.25;
      const bass = Math.sin(2 * Math.PI * bassNotes[step] * t) * Math.exp(-stepT * 6) * 0.24;
      const lead =
        (step % 2 === 0 ? 1 : 0.6) *
        Math.sin(2 * Math.PI * leadNotes[step] * t) *
        Math.exp(-stepT * 9) *
        0.13;
      const kickCycle = t % 0.5;
      const kick =
        kickCycle < 0.14
          ? Math.sin(2 * Math.PI * (130 * Math.exp(-kickCycle * 25) + 48) * kickCycle) *
            Math.exp(-kickCycle * 18) *
            0.34
          : 0;
      const s = (bass + lead + kick) * 0.7;
      left[i] = s;
      right[i] = s;
    }
  } else if (preset === 'sad-piano') {
    const notes = [220.0, 261.63, 329.63, 293.66, 174.61, 220.0, 261.63, 246.94];
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      const step = Math.floor(t / 1.0) % notes.length;
      const st = t % 1.0;
      const f = notes[step];
      const key =
        (Math.sin(2 * Math.PI * f * t) * 0.26 +
          Math.sin(2 * Math.PI * f * 2 * t) * 0.08 +
          Math.sin(2 * Math.PI * f * 0.5 * t) * 0.14) *
        Math.exp(-st * 2.2) *
        Math.min(1, st * 45);
      left[i] = key * 0.75;
      right[i] = key * 0.72;
    }
  } else if (preset === 'trap-808') {
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      const subT = t % 0.75;
      const sub =
        Math.sin(2 * Math.PI * (78 * Math.exp(-subT * 5) + 42) * subT) *
        Math.exp(-subT * 3.5) *
        0.46;
      const hatT = t % 0.125;
      const hat = hatT < 0.02 ? (Math.random() * 2 - 1) * Math.exp(-hatT * 140) * 0.14 : 0;
      const bellT = t % 1.5;
      const bell = Math.sin(2 * Math.PI * 587.33 * t) * Math.exp(-bellT * 4) * 0.12;
      const s = (sub + hat + bell) * 0.7;
      left[i] = s;
      right[i] = s;
    }
  } else if (preset === 'dream-pop' || preset === 'retro-synthwave') {
    const arp =
      preset === 'dream-pop'
        ? [329.63, 392.0, 493.88, 659.25]
        : [220.0, 261.63, 329.63, 440.0];
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      const step = Math.floor(t / 0.25) % arp.length;
      const st = t % 0.25;
      const synth =
        Math.sin(2 * Math.PI * arp[step] * t) * Math.exp(-st * 5) * 0.2 +
        Math.sin(2 * Math.PI * 110 * t) * 0.16;
      const kickT = t % 0.5;
      const kick =
        kickT < 0.14
          ? Math.sin(2 * Math.PI * (120 * Math.exp(-kickT * 22) + 46) * kickT) *
            Math.exp(-kickT * 16) *
            0.3
          : 0;
      const s = (synth + kick) * 0.7;
      left[i] = s;
      right[i] = s * 0.96;
    }
  } else if (preset === 'acoustic-coffee') {
    const chords = [261.63, 329.63, 392.0, 523.25, 440.0, 392.0, 329.63, 293.66];
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      const step = Math.floor(t / 0.5) % chords.length;
      const st = t % 0.5;
      const g =
        (Math.sin(2 * Math.PI * chords[step] * t) * 0.24 +
          Math.sin(2 * Math.PI * chords[step] * 2 * t) * 0.08) *
        Math.exp(-st * 4.5);
      left[i] = g * 0.8;
      right[i] = g * 0.78;
    }
  } else if (preset === 'motivational-rise' || preset === 'cinematic-pad') {
    const freqs =
      preset === 'motivational-rise'
        ? [130.81, 196.0, 261.63, 329.63, 392.0]
        : [110, 164.81, 220, 261.63, 329.63];
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      let sum = 0;
      for (let f = 0; f < freqs.length; f++) {
        const mod = 0.5 + 0.5 * Math.sin(t * 0.35 + f * 1.1);
        sum += Math.sin(2 * Math.PI * freqs[f] * t) * 0.1 * mod;
      }
      const swell = 0.5 + 0.5 * Math.sin(Math.PI * (t / duration));
      const pulse =
        preset === 'motivational-rise' && (t % 0.5) < 0.12
          ? Math.sin(2 * Math.PI * 65 * t) * Math.exp(-(t % 0.5) * 18) * 0.25
          : 0;
      left[i] = sum * (0.4 + 0.6 * swell) + pulse;
      right[i] = sum * (0.4 + 0.6 * swell) * 0.98 + pulse;
    }
  } else if (preset === 'sfx-whoosh') {
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      const env = Math.sin(Math.PI * (t / duration));
      const noise = Math.random() * 2 - 1;
      const sweep = Math.sin(2 * Math.PI * (180 + 500 * env) * t) * 0.15;
      const s = (noise * 0.25 + sweep) * Math.pow(env, 1.8);
      left[i] = s;
      right[i] = s;
    }
  } else if (preset === 'sfx-pop') {
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      const freq = 620 * Math.exp(-t * 28) + 180;
      const s = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 22) * 0.55;
      left[i] = s;
      right[i] = s;
    }
  } else if (preset === 'sfx-bass') {
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      const freq = 95 * Math.exp(-t * 2.5) + 34;
      const s = Math.tanh(Math.sin(2 * Math.PI * freq * t) * 2.2) * Math.exp(-t * 2.2) * 0.55;
      left[i] = s;
      right[i] = s;
    }
  } else if (preset === 'sfx-riser') {
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      const prog = t / duration;
      const freq = 90 + Math.pow(prog, 2.2) * 980;
      const tone = Math.sin(2 * Math.PI * freq * t) * 0.28 + Math.sin(2 * Math.PI * freq * 1.5 * t) * 0.1;
      const air = (Math.random() * 2 - 1) * 0.22 * prog;
      const env = Math.pow(prog, 1.7) * (prog > 0.96 ? (1 - prog) / 0.04 : 1);
      const s = (tone + air) * env * 0.85;
      left[i] = s;
      right[i] = s * (0.9 + 0.1 * Math.sin(t * 14));
    }
  } else if (preset === 'sfx-shutter') {
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      const c1 = t < 0.04 ? (Math.random() * 2 - 1) * Math.exp(-t * 95) * 0.6 : 0;
      const c2 = t > 0.08 && t < 0.14 ? (Math.random() * 2 - 1) * Math.exp(-(t - 0.08) * 90) * 0.45 : 0;
      left[i] = c1 + c2;
      right[i] = c1 + c2;
    }
  } else if (preset === 'sfx-vinyl') {
    for (let i = 0; i < length; i++) {
      const crackle = Math.random() > 0.992 ? (Math.random() * 2 - 1) * 0.45 : (Math.random() * 2 - 1) * 0.025;
      left[i] = crackle;
      right[i] = crackle;
    }
  } else if (preset === 'sfx-chime') {
    const notes = [880, 1174.66, 1396.91, 1760];
    for (let i = 0; i < length; i++) {
      const t = i / sampleRate;
      let s = 0;
      notes.forEach((f, idx) => {
        const dt = t - idx * 0.1;
        if (dt > 0) s += Math.sin(2 * Math.PI * f * dt) * Math.exp(-dt * 4.5) * 0.18;
      });
      left[i] = s;
      right[i] = s;
    }
  }

  return buffer;
}

export async function extractAudioWaveform(
  url: string,
  samples = 64
): Promise<{ waveform: number[]; duration: number }> {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const res = await fetch(url);
    const arrayBuf = await res.arrayBuffer();
    const audioBuf = await ctx.decodeAudioData(arrayBuf);
    const channel = audioBuf.getChannelData(0);
    const blockSize = Math.max(1, Math.floor(channel.length / samples));
    const waveform: number[] = [];
    for (let i = 0; i < samples; i++) {
      let peak = 0;
      const start = i * blockSize;
      for (let j = 0; j < blockSize && start + j < channel.length; j += 8) {
        const val = Math.abs(channel[start + j]);
        if (val > peak) peak = val;
      }
      waveform.push(Math.min(1, Math.max(0.08, Number(peak.toFixed(2)))));
    }
    await ctx.close();
    return { waveform, duration: audioBuf.duration };
  } catch {
    return {
      waveform: Array.from({ length: samples }, (_, i) => 0.25 + 0.35 * Math.abs(Math.sin(i * 0.6))),
      duration: 10,
    };
  }
}

interface ActiveSource {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

export class TimelineAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bufferCache = new Map<string, AudioBuffer>();
  private activeSources = new Map<string, ActiveSource>();
  private htmlAudios = new Map<string, HTMLAudioElement>();
  private exportDest: MediaStreamAudioDestinationNode | null = null;
  private masterMuted = false;

  public ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setMasterMuted(muted: boolean) {
    this.masterMuted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.02);
    }
    for (const [, el] of this.htmlAudios) {
      el.muted = muted;
    }
  }

  public async preloadMediaAudio(mediaList: MediaItem[]): Promise<void> {
    const ctx = this.ensureContext();
    for (const item of mediaList) {
      if (item.type !== 'audio') continue;
      if (this.bufferCache.has(item.id)) continue;

      if (item.synthPreset) {
        const buf = generateSynthBuffer(ctx, item.synthPreset);
        this.bufferCache.set(item.id, buf);
      } else if (item.url && !item.url.startsWith('synth://')) {
        try {
          const resp = await fetch(item.url);
          const arr = await resp.arrayBuffer();
          const buf = await ctx.decodeAudioData(arr);
          this.bufferCache.set(item.id, buf);
        } catch {
          // Will fall back to HTMLAudioElement playback
        }
      }
    }
  }

  public startPlayback(clips: TimelineClip[], mediaList: MediaItem[], fromTime: number, forExport = false): MediaStream | null {
    this.stopAll();
    const ctx = this.ensureContext();
    if (!this.masterGain) return null;

    let destination: AudioNode = this.masterGain;
    let exportStream: MediaStream | null = null;

    if (forExport) {
      this.exportDest = ctx.createMediaStreamDestination();
      destination = this.exportDest;
      exportStream = this.exportDest.stream;
    }

    const now = ctx.currentTime;
    const audioClips = clips.filter((c) => c.trackType === 'audio' && !c.muted && c.volume > 0);

    for (const clip of audioClips) {
      const media = mediaList.find((m) => m.id === clip.mediaId);
      if (!media) continue;
      let buf = this.bufferCache.get(media.id);
      if (!buf && media.synthPreset) {
        buf = generateSynthBuffer(ctx, media.synthPreset);
        this.bufferCache.set(media.id, buf);
      }

      const clipEnd = clip.startTime + clip.duration;
      if (clipEnd <= fromTime) continue;

      if (!buf) {
        // Fallback HTMLAudioElement playback for external URLs when not in WebAudio buffer cache
        if (!forExport && media.url && !media.url.startsWith('synth://')) {
          const delayMs = Math.max(0, (clip.startTime - fromTime) * 1000);
          const offsetInClip = Math.max(0, fromTime - clip.startTime);
          const audioEl = new Audio(media.url);
          audioEl.muted = this.masterMuted;
          audioEl.volume = Math.max(0, Math.min(1, clip.volume));
          audioEl.playbackRate = Math.max(0.5, Math.min(2, clip.speed || 1));
          const timer = window.setTimeout(() => {
            if (!this.htmlAudios.has(clip.id)) return;
            audioEl.currentTime = (clip.trimStart + offsetInClip) % 29;
            void audioEl.play().catch(() => {});
          }, delayMs);
          (audioEl as HTMLAudioElement & { _startTimer?: number })._startTimer = timer;
          this.htmlAudios.set(clip.id, audioEl);
        }
        continue;
      }

      const source = ctx.createBufferSource();
      source.buffer = buf;

      let rate = clip.speed || 1;
      if (clip.voiceEffect === 'chipmunk') rate *= 1.45;
      else if (clip.voiceEffect === 'deep') rate *= 0.72;
      source.playbackRate.value = rate;

      if (clip.duration > buf.duration && !media.synthPreset?.startsWith('sfx-')) {
        source.loop = true;
      }

      const gain = ctx.createGain();
      const targetVol = Math.max(0, Math.min(2, clip.volume));

      const delay = Math.max(0, clip.startTime - fromTime);
      const startAt = now + delay;
      const offsetInClip = Math.max(0, fromTime - clip.startTime);
      const mediaOffset = (clip.trimStart + offsetInClip * rate) % buf.duration;
      const remainingDuration = clip.duration - offsetInClip;

      if (clip.fadeIn > 0 && offsetInClip < clip.fadeIn) {
        const remainingFade = clip.fadeIn - offsetInClip;
        const startRatio = offsetInClip / clip.fadeIn;
        gain.gain.setValueAtTime(targetVol * startRatio, startAt);
        gain.gain.linearRampToValueAtTime(targetVol, startAt + remainingFade);
      } else {
        gain.gain.setValueAtTime(targetVol, startAt);
      }

      if (clip.fadeOut > 0 && remainingDuration > 0.05) {
        const fadeStart = Math.max(startAt, startAt + remainingDuration - clip.fadeOut);
        gain.gain.setValueAtTime(targetVol, fadeStart);
        gain.gain.linearRampToValueAtTime(0.001, startAt + remainingDuration);
      }

      if (clip.voiceEffect === 'radio') {
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1400;
        filter.Q.value = 1.6;
        source.connect(filter);
        filter.connect(gain);
      } else if (clip.voiceEffect === 'robot') {
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 980;
        filter.Q.value = 2.4;

        const modGain = ctx.createGain();
        modGain.gain.value = 0.65;
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = 38;
        const oscDepth = ctx.createGain();
        oscDepth.gain.value = 0.45;
        osc.connect(oscDepth);
        oscDepth.connect(modGain.gain);
        osc.start(startAt);
        osc.stop(startAt + remainingDuration + 0.05);

        source.connect(filter);
        filter.connect(modGain);
        modGain.connect(gain);
      } else if (clip.voiceEffect === 'echo') {
        const delayNode = ctx.createDelay();
        delayNode.delayTime.value = 0.24;
        const fb = ctx.createGain();
        fb.gain.value = 0.35;
        source.connect(gain);
        source.connect(delayNode);
        delayNode.connect(fb);
        fb.connect(delayNode);
        delayNode.connect(gain);
      } else {
        source.connect(gain);
      }

      gain.connect(destination);

      source.start(startAt, mediaOffset, remainingDuration);
      this.activeSources.set(clip.id, { source, gain });
    }

    return exportStream;
  }

  public detectBeatTimes(media: MediaItem | undefined, totalSeconds: number): number[] {
    const beats: number[] = [];
    const buf = media ? this.bufferCache.get(media.id) : undefined;
    if (buf && buf.numberOfChannels > 0) {
      const ch = buf.getChannelData(0);
      const sr = buf.sampleRate;
      const winSize = Math.floor(sr * 0.08);
      const energies: number[] = [];
      for (let i = 0; i < ch.length; i += winSize) {
        let sum = 0;
        const end = Math.min(ch.length, i + winSize);
        for (let j = i; j < end; j += 4) {
          sum += ch[j] * ch[j];
        }
        energies.push(sum / Math.max(1, (end - i) / 4));
      }
      const avg = energies.reduce((a, b) => a + b, 0) / Math.max(1, energies.length);
      let lastBeat = -1;
      for (let idx = 1; idx < energies.length - 1; idx++) {
        const t = (idx * winSize) / sr;
        if (
          energies[idx] > avg * 1.35 &&
          energies[idx] >= energies[idx - 1] &&
          energies[idx] >= energies[idx + 1] &&
          t - lastBeat >= 0.42
        ) {
          beats.push(Number(t.toFixed(2)));
          lastBeat = t;
        }
      }
    }

    if (beats.length >= 2) {
      // Tile beats across totalSeconds if track loops
      const loopLen = buf ? buf.duration : 16;
      const out: number[] = [];
      for (let offset = 0; offset < totalSeconds; offset += Math.max(1, loopLen)) {
        for (const b of beats) {
          const bt = Number((offset + b).toFixed(2));
          if (bt > 0.35 && bt < totalSeconds - 0.3) out.push(bt);
        }
      }
      if (out.length >= 2) return out;
    }

    // Fallback rhythmic grid based on waveform peaks or 0.75s tempo
    const wf = media?.waveform || [];
    const step = 0.75;
    const out: number[] = [];
    for (let t = step; t < totalSeconds - 0.35; t += step) {
      const wfIdx = wf.length > 0 ? Math.floor((t / Math.max(1, totalSeconds)) * wf.length) % wf.length : 0;
      if (wf.length === 0 || wf[wfIdx] >= 0.25 || out.length === 0 || t - out[out.length - 1] >= 1.2) {
        out.push(Number(t.toFixed(2)));
      }
    }
    return out;
  }

  public previewSoundOnce(media: MediaItem) {
    this.stopAll();
    const ctx = this.ensureContext();
    if (!this.masterGain) return;
    let buf = this.bufferCache.get(media.id);
    if (!buf && media.synthPreset) {
      buf = generateSynthBuffer(ctx, media.synthPreset);
      this.bufferCache.set(media.id, buf);
    }
    if (buf) {
      const source = ctx.createBufferSource();
      source.buffer = buf;
      const gain = ctx.createGain();
      gain.gain.value = 0.7;
      source.connect(gain);
      gain.connect(this.masterGain);
      source.start(0, 0, Math.min(4.5, buf.duration));
      this.activeSources.set(`preview-${media.id}`, { source, gain });
    } else if (media.url && !media.url.startsWith('synth://')) {
      const audioEl = new Audio(media.url);
      audioEl.muted = this.masterMuted;
      audioEl.volume = 0.75;
      void audioEl.play().catch(() => {});
      this.htmlAudios.set(`preview-${media.id}`, audioEl);
    }
  }

  public cleanupUnusedBuffers(activeMediaIds: Set<string>, activeTimelineAudioMediaIds?: Set<string>) {
    for (const [id] of this.bufferCache) {
      const stillInLibrary = activeMediaIds.has(id);
      const stillUsedOnTimeline = activeTimelineAudioMediaIds
        ? activeTimelineAudioMediaIds.has(id)
        : true;
      // Keep lightweight synth buffers unless removed from library; drop decoded heavy user audio if unused
      if (!stillInLibrary || (!stillUsedOnTimeline && id.startsWith('local-'))) {
        this.bufferCache.delete(id);
      }
    }
  }

  public clearAllBuffers() {
    this.stopAll();
    this.bufferCache.clear();
  }

  public stopAll() {
    for (const [, active] of this.activeSources) {
      try {
        active.source.stop();
        active.source.disconnect();
        active.gain.disconnect();
      } catch {
        // Ignore already stopped sources
      }
    }
    this.activeSources.clear();

    for (const [, el] of this.htmlAudios) {
      const t = (el as HTMLAudioElement & { _startTimer?: number })._startTimer;
      if (t) clearTimeout(t);
      try {
        el.pause();
        el.src = '';
      } catch {
        // Ignore
      }
    }
    this.htmlAudios.clear();
  }
}

export const audioEngine = new TimelineAudioEngine();
