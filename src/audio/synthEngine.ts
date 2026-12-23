import { clamp01, extractAudioBands, type AudioBands } from '../core/audioMath';

export type AudioSourceMode = 'pulse' | 'synth' | 'mic';

export type GrooveId = 'deep-house' | 'acid-techno' | 'cosmic-dub' | 'liquid-dnb';

export type MicStatus = 'idle' | 'requesting' | 'active' | 'denied' | 'error' | 'unsupported';

export interface GrooveDefinition {
  readonly id: GrooveId;
  readonly name: string;
  readonly defaultBpm: number;
  readonly label: string;
  readonly kickSteps: readonly number[];
  readonly snareSteps: readonly number[];
  readonly hatSteps: readonly number[];
  readonly openHatSteps: readonly number[];
  /** MIDI note numbers per 16th step (0 = rest). */
  readonly bassNotes: readonly number[];
  /** Step indices where atmospheric chord stabs trigger. */
  readonly chordSteps: readonly number[];
  /** Voiced chord MIDI notes. */
  readonly chordVoicings: readonly (readonly number[])[];
  readonly bassWaveform: OscillatorType;
  readonly bassCutoffHz: number;
  readonly bassResonance: number;
  readonly delayFeedback: number;
}

export const SPECTRUM_BAR_COUNT = 24;

export const GROOVES: readonly GrooveDefinition[] = [
  {
    id: 'deep-house',
    name: 'Deep House',
    defaultBpm: 126,
    label: 'Deep House (126 BPM)',
    kickSteps: [0, 4, 8, 12],
    snareSteps: [4, 12],
    hatSteps: [2, 6, 10, 14],
    openHatSteps: [2, 10],
    bassNotes: [36, 0, 0, 36, 0, 0, 39, 0, 41, 0, 0, 39, 0, 36, 0, 34],
    chordSteps: [0, 6, 11],
    chordVoicings: [
      [60, 63, 67, 70, 74], // Cm9
      [58, 62, 65, 69, 72], // Bbmaj9
    ],
    bassWaveform: 'triangle',
    bassCutoffHz: 520,
    bassResonance: 4.5,
    delayFeedback: 0.36,
  },
  {
    id: 'acid-techno',
    name: 'Acid Techno',
    defaultBpm: 134,
    label: 'Acid Techno (134 BPM)',
    kickSteps: [0, 4, 8, 12],
    snareSteps: [4, 12],
    hatSteps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    openHatSteps: [2, 6, 10, 14],
    bassNotes: [33, 33, 45, 33, 36, 0, 40, 33, 33, 45, 38, 33, 43, 0, 40, 36],
    chordSteps: [0, 10],
    chordVoicings: [
      [57, 64, 67, 71], // Am9 sharp
      [55, 62, 67, 71],
    ],
    bassWaveform: 'sawtooth',
    bassCutoffHz: 980,
    bassResonance: 12.5,
    delayFeedback: 0.32,
  },
  {
    id: 'cosmic-dub',
    name: 'Cosmic Dub',
    defaultBpm: 96,
    label: 'Cosmic Dub (96 BPM)',
    kickSteps: [0, 6, 10],
    snareSteps: [8],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    openHatSteps: [6, 14],
    bassNotes: [31, 0, 0, 31, 0, 0, 34, 0, 36, 0, 34, 0, 31, 0, 29, 0],
    chordSteps: [2, 10, 14],
    chordVoicings: [
      [55, 58, 62, 65], // Gm7
      [53, 57, 60, 65], // Fmaj
    ],
    bassWaveform: 'sine',
    bassCutoffHz: 420,
    bassResonance: 2.5,
    delayFeedback: 0.56,
  },
  {
    id: 'liquid-dnb',
    name: 'Liquid DnB',
    defaultBpm: 168,
    label: 'Liquid DnB (168 BPM)',
    kickSteps: [0, 10],
    snareSteps: [4, 12],
    hatSteps: [0, 2, 4, 6, 7, 8, 10, 12, 14, 15],
    openHatSteps: [6, 14],
    bassNotes: [38, 0, 0, 0, 0, 0, 41, 0, 45, 0, 43, 0, 41, 0, 38, 0],
    chordSteps: [0, 8],
    chordVoicings: [
      [62, 65, 69, 72, 76], // Dm9
      [60, 64, 67, 71, 74], // Cmaj9
    ],
    bassWaveform: 'triangle',
    bassCutoffHz: 620,
    bassResonance: 3.2,
    delayFeedback: 0.44,
  },
] as const;

const DEFAULT_GROOVE: GrooveDefinition = {
  id: 'deep-house',
  name: 'Deep House',
  defaultBpm: 126,
  label: 'Deep House (126 BPM)',
  kickSteps: [0, 4, 8, 12],
  snareSteps: [4, 12],
  hatSteps: [2, 6, 10, 14],
  openHatSteps: [2, 10],
  bassNotes: [36, 0, 0, 36, 0, 0, 39, 0, 41, 0, 0, 39, 0, 36, 0, 34],
  chordSteps: [0, 6, 11],
  chordVoicings: [
    [60, 63, 67, 70, 74],
    [58, 62, 65, 69, 72],
  ],
  bassWaveform: 'triangle',
  bassCutoffHz: 520,
  bassResonance: 4.5,
  delayFeedback: 0.36,
};

export function getGrooveById(id: GrooveId): GrooveDefinition {
  return GROOVES.find((groove) => groove.id === id) ?? DEFAULT_GROOVE;
}

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export interface AudioFrameSample {
  readonly bands: AudioBands;
  readonly bars: Float32Array;
}

/**
 * Unified real-time audio engine supporting:
 * 1. Visual Demo Pulse (zero-permission simulated groove active immediately on page load)
 * 2. Web Audio DJ Beat Synthesizer (4 grooves, 70–180 BPM, real AnalyserNode FFT)
 * 3. Live Microphone / Loopback Input (MediaStream routed to AnalyserNode, muted monitor)
 */
export class PrimeAudioEngine {
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private masterGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedbackGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private freqBuffer: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(128));
  private readonly barsBuffer = new Float32Array(SPECTRUM_BAR_COUNT);

  private mode: AudioSourceMode = 'pulse';
  private groove: GrooveDefinition = DEFAULT_GROOVE;
  private bpm = DEFAULT_GROOVE.defaultBpm;
  private synthPlaying = false;

  // Sequencer scheduling state
  private schedulerTimer: number | null = null;
  private nextStepTime = 0;
  private currentStep = 0;
  private barCounter = 0;

  // Live mic state
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private micStatus: MicStatus = 'idle';
  private micError: string | null = null;

  public getMode(): AudioSourceMode {
    return this.mode;
  }

  public isSynthPlaying(): boolean {
    return this.synthPlaying;
  }

  public getMicStatus(): { status: MicStatus; error: string | null } {
    return { status: this.micStatus, error: this.micError };
  }

  public setBpm(bpm: number): void {
    const clamped = Math.max(70, Math.min(180, Math.round(bpm)));
    this.bpm = clamped;
    if (this.delayNode && this.audioCtx) {
      // Dotted-eighth stereo-feel dub delay synced to BPM.
      const dottedEighthSec = (60 / this.bpm) * 0.75;
      this.delayNode.delayTime.setTargetAtTime(
        Math.min(0.95, dottedEighthSec),
        this.audioCtx.currentTime,
        0.04,
      );
    }
  }

  public setGroove(grooveId: GrooveId): void {
    this.groove = getGrooveById(grooveId);
    if (this.delayFeedbackGain && this.audioCtx) {
      this.delayFeedbackGain.gain.setTargetAtTime(
        this.groove.delayFeedback,
        this.audioCtx.currentTime,
        0.05,
      );
    }
  }

  public setMode(nextMode: AudioSourceMode): void {
    if (nextMode !== 'synth') {
      this.pauseSynth();
    }
    if (nextMode !== 'mic') {
      this.stopMic();
    }
    this.mode = nextMode;
  }

  private ensureAudioContext(): AudioContext {
    if (!this.audioCtx) {
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtxCtor) {
        throw new Error('Web Audio API is not supported in this browser.');
      }
      const ctx = new AudioCtxCtor();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.72;
      analyser.minDecibels = -88;
      analyser.maxDecibels = -12;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.16;

      const masterGain = ctx.createGain();
      masterGain.gain.value = 0.82;

      // Shared tempo-synced dub/club delay bus for chord stabs.
      const delayNode = ctx.createDelay(1.2);
      delayNode.delayTime.value = Math.min(0.95, (60 / this.bpm) * 0.75);

      const delayFilter = ctx.createBiquadFilter();
      delayFilter.type = 'lowpass';
      delayFilter.frequency.value = 2400;

      const delayFeedback = ctx.createGain();
      delayFeedback.gain.value = this.groove.delayFeedback;

      delayNode.connect(delayFilter);
      delayFilter.connect(delayFeedback);
      delayFeedback.connect(delayNode);
      delayFilter.connect(masterGain);

      masterGain.connect(compressor);
      compressor.connect(analyser);
      analyser.connect(ctx.destination);

      this.audioCtx = ctx;
      this.analyser = analyser;
      this.masterGain = masterGain;
      this.delayNode = delayNode;
      this.delayFeedbackGain = delayFeedback;
      this.freqBuffer = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      this.noiseBuffer = this.createNoiseBuffer(ctx);
    }
    return this.audioCtx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.45);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private unlockAudioEl: HTMLAudioElement | null = null;

  private primeMobilePlaybackSession(): void {
    if (typeof navigator !== 'undefined') {
      const nav = navigator as Navigator & { audioSession?: { type: string } };
      if (nav.audioSession && nav.audioSession.type !== 'playback') {
        try {
          nav.audioSession.type = 'playback';
        } catch {
          // Ignore on unsupported browsers
        }
      }
    }
    if (typeof document === 'undefined') return;
    try {
      if (!this.unlockAudioEl) {
        const sampleRate = 8000;
        const numSamples = 800;
        const bytes = new Uint8Array(44 + numSamples);
        const view = new DataView(bytes.buffer);
        const writeStr = (off: number, s: string) => {
          for (let i = 0; i < s.length; i += 1) bytes[off + i] = s.charCodeAt(i);
        };
        writeStr(0, 'RIFF');
        view.setUint32(4, 36 + numSamples, true);
        writeStr(8, 'WAVE');
        writeStr(12, 'fmt ');
        view.setUint32(16, 16, true);
        view.setUint16(20, 1, true);
        view.setUint16(22, 1, true);
        view.setUint32(24, sampleRate, true);
        view.setUint32(28, sampleRate, true);
        view.setUint16(32, 1, true);
        view.setUint16(34, 8, true);
        writeStr(36, 'data');
        view.setUint32(40, numSamples, true);
        bytes.fill(0x80, 44);
        let bin = '';
        for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i] ?? 0x80);

        const el = document.createElement('audio');
        el.setAttribute('playsinline', '');
        el.setAttribute('webkit-playsinline', '');
        el.setAttribute('x-webkit-airplay', 'deny');
        el.loop = true;
        el.muted = false;
        el.volume = 1;
        el.preload = 'auto';
        el.src = `data:audio/wav;base64,${btoa(bin)}`;
        this.unlockAudioEl = el;
      }
      if (this.unlockAudioEl.paused) {
        void this.unlockAudioEl.play()?.catch(() => undefined);
      }
    } catch {
      // Ignore in restricted environments
    }
  }

  public async startSynth(): Promise<void> {
    this.stopMic();
    this.mode = 'synth';
    // Synchronously unlock iOS Chrome / Safari playback audio session inside tap gesture
    this.primeMobilePlaybackSession();
    const ctx = this.ensureAudioContext();
    if (ctx.state !== 'running') {
      await ctx.resume();
    }
    if (this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(0.82, ctx.currentTime, 0.02);
    }

    if (this.synthPlaying) {
      return;
    }

    this.synthPlaying = true;
    this.currentStep = 0;
    this.nextStepTime = ctx.currentTime + 0.05;

    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
    }
    this.schedulerTimer = window.setInterval(() => {
      this.scheduleAhead();
    }, 25);
  }

  public pauseSynth(): void {
    this.synthPlaying = false;
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (this.unlockAudioEl && !this.unlockAudioEl.paused) {
      try {
        this.unlockAudioEl.pause();
      } catch {
        // Ignore
      }
    }
    if (this.masterGain && this.audioCtx) {
      this.masterGain.gain.setTargetAtTime(0.0001, this.audioCtx.currentTime, 0.03);
    }
  }

  public async startMic(): Promise<{ status: MicStatus; error: string | null }> {
    this.pauseSynth();
    this.mode = 'mic';

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      this.micStatus = 'unsupported';
      this.micError = 'Microphone capture requires a modern browser over HTTPS or localhost.';
      return this.getMicStatus();
    }

    this.micStatus = 'requesting';
    this.micError = null;

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }

      const ctx = this.ensureAudioContext();
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      // Disconnect any previous mic stream cleanly.
      this.stopMicNodesOnly();

      // Create a dedicated mic analyser not connected to destination (zero feedback!).
      const micAnalyser = ctx.createAnalyser();
      micAnalyser.fftSize = 256;
      micAnalyser.smoothingTimeConstant = 0.72;
      micAnalyser.minDecibels = -85;
      micAnalyser.maxDecibels = -10;

      const source = ctx.createMediaStreamSource(stream);
      source.connect(micAnalyser);

      this.micStream = stream;
      this.micSource = source;
      this.analyser = micAnalyser;
      this.freqBuffer = new Uint8Array(new ArrayBuffer(micAnalyser.frequencyBinCount));
      this.micStatus = 'active';
      this.micError = null;
      return this.getMicStatus();
    } catch (err: unknown) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        this.micStatus = 'denied';
        this.micError =
          'Microphone permission was denied. Allow mic access in your browser or switch to DJ Synth / Visual Pulse.';
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        this.micStatus = 'error';
        this.micError = 'No microphone or audio input device was detected.';
      } else {
        this.micStatus = 'error';
        this.micError =
          err instanceof Error
            ? `Could not access microphone: ${err.message}`
            : 'Could not access microphone input.';
      }
      return this.getMicStatus();
    }
  }

  private stopMicNodesOnly(): void {
    if (this.micSource) {
      try {
        this.micSource.disconnect();
      } catch {
        // Ignore disconnect errors on already torn-down nodes.
      }
      this.micSource = null;
    }
    if (this.micStream) {
      for (const track of this.micStream.getTracks()) {
        track.stop();
      }
      this.micStream = null;
    }
  }

  public stopMic(): void {
    this.stopMicNodesOnly();
    // Reconnect main synth analyser if AudioContext already exists.
    if (this.audioCtx && this.masterGain) {
      const synthAnalyser = this.audioCtx.createAnalyser();
      synthAnalyser.fftSize = 256;
      synthAnalyser.smoothingTimeConstant = 0.72;
      synthAnalyser.minDecibels = -88;
      synthAnalyser.maxDecibels = -12;
      const compressor = this.audioCtx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.ratio.value = 6;
      try {
        this.masterGain.disconnect();
      } catch {
        // Ignore
      }
      this.masterGain.connect(compressor);
      compressor.connect(synthAnalyser);
      synthAnalyser.connect(this.audioCtx.destination);
      this.analyser = synthAnalyser;
      this.freqBuffer = new Uint8Array(new ArrayBuffer(synthAnalyser.frequencyBinCount));
    }
    if (this.micStatus === 'active' || this.micStatus === 'requesting') {
      this.micStatus = 'idle';
    }
  }

  private scheduleAhead(): void {
    if (!this.synthPlaying || !this.audioCtx) {
      return;
    }
    const lookaheadSec = 0.11;
    const stepDurationSec = 60 / this.bpm / 4; // 16th note

    while (this.nextStepTime < this.audioCtx.currentTime + lookaheadSec) {
      this.triggerStep(this.currentStep, this.nextStepTime, stepDurationSec);
      this.nextStepTime += stepDurationSec;
      this.currentStep = (this.currentStep + 1) % 16;
      if (this.currentStep === 0) {
        this.barCounter += 1;
      }
    }
  }

  private triggerStep(step: number, time: number, stepDur: number): void {
    if (!this.audioCtx || !this.masterGain) {
      return;
    }
    const g = this.groove;

    if (g.kickSteps.includes(step)) {
      this.playKick(time);
    }
    if (g.snareSteps.includes(step)) {
      this.playSnare(time, g.id === 'liquid-dnb' || g.id === 'cosmic-dub' ? 0.36 : 0.22);
    }
    if (g.hatSteps.includes(step)) {
      const isOpen = g.openHatSteps.includes(step);
      const accent = step % 4 === 2 ? 0.24 : 0.12;
      this.playHiHat(time, isOpen, accent);
    }
    const bassMidi = g.bassNotes[step] ?? 0;
    if (bassMidi > 0) {
      const sweep = g.id === 'acid-techno' ? 0.65 + 0.55 * Math.sin(this.barCounter * 0.9 + step * 0.45) : 1;
      this.playBass(time, midiToHz(bassMidi), stepDur * 1.4, sweep);
    }
    if (g.chordSteps.includes(step)) {
      const voicing = g.chordVoicings[this.barCounter % g.chordVoicings.length] ?? g.chordVoicings[0];
      if (voicing) {
        this.playChordStab(time, voicing, stepDur * 2.6);
      }
    }
  }

  private playKick(time: number): void {
    if (!this.audioCtx || !this.masterGain) return;
    const ctx = this.audioCtx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(148, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.09);
    osc.frequency.exponentialRampToValueAtTime(34, time + 0.28);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.95, time + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.32);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(time);
    osc.stop(time + 0.34);
  }

  private playSnare(time: number, level: number): void {
    if (!this.audioCtx || !this.masterGain || !this.noiseBuffer) return;
    const ctx = this.audioCtx;

    // Crisp filtered noise burst
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1850, time);
    filter.Q.value = 1.1;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(level, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(time);
    noise.stop(time + 0.18);

    // Subtle tonal snare body
    const body = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(210, time);
    body.frequency.exponentialRampToValueAtTime(115, time + 0.07);
    bodyGain.gain.setValueAtTime(level * 0.55, time);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, time + 0.09);
    body.connect(bodyGain);
    bodyGain.connect(this.masterGain);
    body.start(time);
    body.stop(time + 0.1);
  }

  private playHiHat(time: number, isOpen: boolean, level: number): void {
    if (!this.audioCtx || !this.masterGain || !this.noiseBuffer) return;
    const ctx = this.audioCtx;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(isOpen ? 6800 : 8600, time);

    const gain = ctx.createGain();
    const decay = isOpen ? 0.19 : 0.055;
    gain.gain.setValueAtTime(level, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + decay);

    noise.connect(hp);
    hp.connect(gain);
    gain.connect(this.masterGain);
    noise.start(time);
    noise.stop(time + decay + 0.02);
  }

  private playBass(time: number, freq: number, duration: number, sweep: number): void {
    if (!this.audioCtx || !this.masterGain) return;
    const ctx = this.audioCtx;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = this.groove.bassWaveform;
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.Q.value = this.groove.bassResonance;
    const peakCutoff = Math.min(3600, this.groove.bassCutoffHz * (1.5 * sweep));
    filter.frequency.setValueAtTime(peakCutoff, time);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(110, this.groove.bassCutoffHz * 0.35),
      time + duration,
    );

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.42, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration + 0.04);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(time);
    osc.stop(time + duration + 0.06);
  }

  private playChordStab(
    time: number,
    voicing: readonly number[],
    duration: number,
  ): void {
    if (!this.audioCtx || !this.masterGain) return;
    const ctx = this.audioCtx;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 2.4;
    filter.frequency.setValueAtTime(2200, time);
    filter.frequency.exponentialRampToValueAtTime(480, time + duration);

    const chordGain = ctx.createGain();
    chordGain.gain.setValueAtTime(0.001, time);
    chordGain.gain.linearRampToValueAtTime(0.18, time + 0.014);
    chordGain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    filter.connect(chordGain);
    chordGain.connect(this.masterGain);
    if (this.delayNode) {
      chordGain.connect(this.delayNode);
    }

    for (let i = 0; i < voicing.length; i += 1) {
      const note = voicing[i];
      if (note === undefined) continue;
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(midiToHz(note), time);
      osc.detune.setValueAtTime((i - 1.5) * 6, time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + duration + 0.04);
    }
  }

  /**
   * Produces a real-time AudioFrameSample for the current audio mode.
   * Always returns valid normalized bands and a 24-bar FFT spectrum array.
   */
  public sample(nowMs: number, bpmOverride?: number): AudioFrameSample {
    const activeBpm = bpmOverride ?? this.bpm;
    const shouldReadAnalyser =
      (this.mode === 'synth' && this.synthPlaying && this.analyser !== null) ||
      (this.mode === 'mic' && this.micStatus === 'active' && this.analyser !== null);

    if (shouldReadAnalyser && this.analyser) {
      this.analyser.getByteFrequencyData(this.freqBuffer);
      const bands = extractAudioBands(this.freqBuffer);
      this.fillSpectrumBarsFromFft(this.freqBuffer);
      return { bands, bars: this.barsBuffer };
    }

    if (this.mode === 'synth' && !this.synthPlaying) {
      // Gentle idle breathing glow when DJ Synth is paused.
      this.fillIdleSpectrum(nowMs);
      return {
        bands: { bass: 0.08, mid: 0.06, treble: 0.05, energy: 0.07 },
        bars: this.barsBuffer,
      };
    }

    if (this.mode === 'mic' && this.micStatus !== 'active') {
      this.fillIdleSpectrum(nowMs);
      return {
        bands: { bass: 0.05, mid: 0.04, treble: 0.04, energy: 0.05 },
        bars: this.barsBuffer,
      };
    }

    return this.sampleVisualDemoPulse(nowMs, activeBpm);
  }

  private fillSpectrumBarsFromFft(bins: Uint8Array): void {
    const binCount = bins.length;
    for (let bar = 0; bar < SPECTRUM_BAR_COUNT; bar += 1) {
      // Logarithmic-ish mapping so bass and mids get rich representation.
      const t0 = bar / SPECTRUM_BAR_COUNT;
      const t1 = (bar + 1) / SPECTRUM_BAR_COUNT;
      const start = Math.floor(Math.pow(t0, 1.45) * binCount);
      const end = Math.max(start + 1, Math.floor(Math.pow(t1, 1.45) * binCount));
      let sum = 0;
      let count = 0;
      for (let i = start; i < end && i < binCount; i += 1) {
        sum += bins[i] ?? 0;
        count += 1;
      }
      this.barsBuffer[bar] = count > 0 ? clamp01(sum / (count * 255)) : 0;
    }
  }

  private fillIdleSpectrum(nowMs: number): void {
    const t = nowMs * 0.0018;
    for (let i = 0; i < SPECTRUM_BAR_COUNT; i += 1) {
      const wave = 0.06 + 0.05 * Math.sin(t + i * 0.45);
      this.barsBuffer[i] = clamp01(wave);
    }
  }

  private sampleVisualDemoPulse(nowMs: number, activeBpm: number): AudioFrameSample {
    const beatsPerSec = activeBpm / 60;
    const beatPos = (nowMs / 1000) * beatsPerSec;
    const beatFrac = beatPos - Math.floor(beatPos);
    const barBeat = Math.floor(beatPos) % 16;

    // Punchy four-on-the-floor kick envelope with extra accent on bar 1 downbeat.
    const isDownbeat = barBeat === 0 || barBeat === 8;
    const kickEnv = Math.exp(-beatFrac * 7.2) * (isDownbeat ? 1.0 : 0.82);

    // Syncopated warm bassline swell on offbeats.
    const subPulse = Math.max(0, Math.sin(beatPos * Math.PI * 2 - 0.7)) * 0.28;
    const bass = clamp01(0.14 + kickEnv * 0.78 + subPulse * 0.3);

    // Mid-range melodic chord stab + 8-bar filter breathing.
    const phraseLfo = 0.5 + 0.5 * Math.sin((beatPos / 16) * Math.PI * 2);
    const chordHit =
      barBeat % 4 === 0 || barBeat % 4 === 2
        ? Math.exp(-((beatPos * 2) % 1) * 4.5) * 0.52
        : 0.18;
    const mid = clamp01(0.16 + chordHit + phraseLfo * 0.24);

    // Crisp offbeat 8th-note hi-hat sparkle.
    const eighthFrac = (beatPos * 2) - Math.floor(beatPos * 2);
    const hatEnv = Math.exp(-eighthFrac * 11.5);
    const shimmer = 0.12 * (0.5 + 0.5 * Math.sin(nowMs * 0.013));
    const treble = clamp01(0.1 + hatEnv * 0.62 + shimmer + phraseLfo * 0.16);

    const energy = clamp01(bass * 0.48 + mid * 0.32 + treble * 0.2);

    // Synthesize matching 24-bar FFT contour.
    for (let i = 0; i < SPECTRUM_BAR_COUNT; i += 1) {
      const norm = i / (SPECTRUM_BAR_COUNT - 1);
      let val: number;
      if (norm < 0.25) {
        const shape = 1 - Math.abs(norm - 0.08) * 2.2;
        val = bass * (0.72 + 0.35 * shape);
      } else if (norm < 0.68) {
        const ripple = 0.82 + 0.24 * Math.sin(beatPos * 3.1 + i * 0.7);
        val = mid * ripple;
      } else {
        const sparkle = 0.75 + 0.32 * Math.sin(nowMs * 0.019 + i * 1.3);
        val = treble * sparkle;
      }
      this.barsBuffer[i] = clamp01(val);
    }

    return {
      bands: { bass, mid, treble, energy },
      bars: this.barsBuffer,
    };
  }

  public dispose(): void {
    this.pauseSynth();
    this.stopMicNodesOnly();
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
    this.analyser = null;
    this.masterGain = null;
    this.delayNode = null;
    this.delayFeedbackGain = null;
  }
}
