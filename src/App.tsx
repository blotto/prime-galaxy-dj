import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  Box,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  HelpCircle,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Pause,
  Play,
  Radio,
  Sparkles,
  Square,
  Video,
  Zap,
} from 'lucide-react';
import {
  GROOVES,
  PrimeAudioEngine,
  SPECTRUM_BAR_COUNT,
  getGrooveById,
  type AudioSourceMode,
  type GrooveId,
  type MicStatus,
} from './audio/synthEngine';
import { detectBeatDrop, smoothValue, type AudioBands } from './core/audioMath';
import {
  CRYSTAL_PRESETS,
  DEFAULT_PRESET_INDEX,
  getPresetByHotkey,
  type CrystalPreset,
} from './core/primes';
import {
  GALAXY_THEMES,
  PrimeGalaxyRenderer,
  getGalaxyTheme,
  isCanvasRecordingSupported,
  type GalaxyThemeId,
} from './visuals/galaxyRenderer';
import { MathModal } from './components/MathModal';

const PRIME_COUNT_OPTIONS = [8_000, 15_000, 30_000, 50_000] as const;

interface TelemetrySnapshot {
  readonly liveK: number;
  readonly fps: number;
  readonly bass: number;
  readonly mid: number;
  readonly treble: number;
}

const DEFAULT_PRESET: CrystalPreset = CRYSTAL_PRESETS[DEFAULT_PRESET_INDEX] ?? {
  id: 'q-30',
  name: 'Primorial Star',
  shortLabel: 'q = 30',
  q: 30,
  k: (Math.PI * 2) / 30,
  spokes: 8,
  spokesLabel: '8 spokes',
  hotkey: '3',
  vibe: '8 razor spokes of 2·3·5 — iconic laser-show geometry',
};

function formatPrimeOption(count: number): string {
  return `${Math.round(count / 1000)}K`;
}

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spectrumCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<PrimeGalaxyRenderer | null>(null);
  const engineRef = useRef<PrimeAudioEngine | null>(null);

  // Audio controls state
  const [audioMode, setAudioMode] = useState<AudioSourceMode>('pulse');
  const [grooveId, setGrooveId] = useState<GrooveId>('deep-house');
  const [bpm, setBpm] = useState<number>(126);
  const [synthPlaying, setSynthPlaying] = useState<boolean>(false);
  const [micStatus, setMicStatus] = useState<MicStatus>('idle');
  const [micError, setMicError] = useState<string | null>(null);

  // Crystal & VJ performance state
  const [presetIndex, setPresetIndex] = useState<number>(DEFAULT_PRESET_INDEX);
  const [autoVj, setAutoVj] = useState<boolean>(false);
  const [beatFlashUi, setBeatFlashUi] = useState<boolean>(false);

  // Visual tuning state
  const [primeCount, setPrimeCount] = useState<number>(30_000);
  const [bassSensitivity, setBassSensitivity] = useState<number>(1.15);
  const [trailPersistence, setTrailPersistence] = useState<number>(0.68);
  const [smoothing, setSmoothing] = useState<number>(0.72);
  const [orbitalDrift, setOrbitalDrift] = useState<number>(0.08);
  const [tilt3d, setTilt3d] = useState<boolean>(false);
  const [themeId, setThemeId] = useState<GalaxyThemeId>('observatory');

  // HUD & utility state
  const [deckOpen, setDeckOpen] = useState<boolean>(true);
  const [hudHidden, setHudHidden] = useState<boolean>(false);
  const [mathOpen, setMathOpen] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [recordingSupported] = useState<boolean>(() => isCanvasRecordingSupported());
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordRemainingSec, setRecordRemainingSec] = useState<number>(15);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Throttled live telemetry for HUD numbers
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>({
    liveK: DEFAULT_PRESET.k,
    fps: 60,
    bass: 0.25,
    mid: 0.2,
    treble: 0.18,
  });

  const activePreset = CRYSTAL_PRESETS[presetIndex] ?? DEFAULT_PRESET;
  const activeTheme = getGalaxyTheme(themeId);

  // Latest settings ref read inside 60 FPS loop without restarting RAF.
  const loopConfigRef = useRef({
    targetBaseK: activePreset.k,
    primeCount,
    bassSensitivity,
    trailPersistence,
    smoothing,
    orbitalDrift,
    tilt3d,
    themeId,
    bpm,
    autoVj,
    presetIndex,
  });

  useEffect(() => {
    loopConfigRef.current = {
      targetBaseK: activePreset.k,
      primeCount,
      bassSensitivity,
      trailPersistence,
      smoothing,
      orbitalDrift,
      tilt3d,
      themeId,
      bpm,
      autoVj,
      presetIndex,
    };
  }, [
    activePreset.k,
    primeCount,
    bassSensitivity,
    trailPersistence,
    smoothing,
    orbitalDrift,
    tilt3d,
    themeId,
    bpm,
    autoVj,
    presetIndex,
  ]);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => {
      setToastMessage(null);
    }, 3600);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const triggerBeatDrop = useCallback(() => {
    rendererRef.current?.triggerBeatDrop(1.0);
    setBeatFlashUi(true);
    window.setTimeout(() => setBeatFlashUi(false), 260);
  }, []);

  const handleSelectMode = useCallback(
    async (nextMode: AudioSourceMode) => {
      const engine = engineRef.current;
      if (!engine) return;

      if (nextMode === 'pulse') {
        engine.setMode('pulse');
        setAudioMode('pulse');
        setSynthPlaying(false);
        setMicStatus('idle');
        setMicError(null);
        return;
      }

      if (nextMode === 'synth') {
        setAudioMode('synth');
        setMicStatus('idle');
        setMicError(null);
        try {
          await engine.startSynth();
          setSynthPlaying(true);
        } catch (err: unknown) {
          setSynthPlaying(false);
          showToast(
            err instanceof Error ? err.message : 'Unable to start Web Audio synthesizer.',
          );
        }
        return;
      }

      // Live microphone mode
      setAudioMode('mic');
      setSynthPlaying(false);
      setMicStatus('requesting');
      setMicError(null);
      const result = await engine.startMic();
      setMicStatus(result.status);
      setMicError(result.error);
      if (result.error) {
        showToast(result.error);
      }
    },
    [showToast],
  );

  const handleToggleSynthPlayback = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine) return;

    if (audioMode !== 'synth') {
      await handleSelectMode('synth');
      return;
    }

    if (engine.isSynthPlaying()) {
      engine.pauseSynth();
      setSynthPlaying(false);
    } else {
      try {
        await engine.startSynth();
        setSynthPlaying(true);
      } catch (err: unknown) {
        showToast(err instanceof Error ? err.message : 'Unable to start audio.');
      }
    }
  }, [audioMode, handleSelectMode, showToast]);

  const handleGrooveChange = useCallback((nextGrooveId: GrooveId) => {
    const groove = getGrooveById(nextGrooveId);
    setGrooveId(nextGrooveId);
    setBpm(groove.defaultBpm);
    engineRef.current?.setGroove(nextGrooveId);
    engineRef.current?.setBpm(groove.defaultBpm);
  }, []);

  const handleBpmChange = useCallback((nextBpm: number) => {
    setBpm(nextBpm);
    engineRef.current?.setBpm(nextBpm);
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      showToast('Fullscreen is unavailable in this viewport.');
    }
  }, [showToast]);

  const handleToggleRecord = useCallback(() => {
    const renderer = rendererRef.current;
    if (!renderer || !recordingSupported) {
      return;
    }
    if (isRecording) {
      renderer.stopRecording();
      return;
    }
    setIsRecording(true);
    setRecordRemainingSec(15);
    const started = renderer.startRecording(15, {
      onRemainingChange: (remaining) => setRecordRemainingSec(remaining),
      onComplete: (blob) => {
        setIsRecording(false);
        setRecordRemainingSec(15);
        if (blob.size > 0) {
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
          link.href = url;
          link.download = `prime-galaxy-dj-${stamp}.webm`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          window.setTimeout(() => URL.revokeObjectURL(url), 5000);
          showToast('Saved 15s WebM galaxy clip.');
        }
      },
      onError: (msg) => {
        setIsRecording(false);
        setRecordRemainingSec(15);
        showToast(msg);
      },
    });
    if (!started) {
      setIsRecording(false);
    }
  }, [isRecording, recordingSupported, showToast]);

  // Listen for browser fullscreen state transitions.
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Main 60 FPS visual & audio animation loop.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new PrimeAudioEngine();
    const renderer = new PrimeGalaxyRenderer(canvas, loopConfigRef.current.targetBaseK);
    engineRef.current = engine;
    rendererRef.current = renderer;

    const handleResize = () => {
      renderer.resize();
    };
    window.addEventListener('resize', handleResize);

    let rafId = 0;
    let smoothedBands: AudioBands = { bass: 0.2, mid: 0.15, treble: 0.15, energy: 0.18 };
    let avgBass = 0.25;
    let lastBeatMs = 0;
    let lastAutoVjSwitchMs = 0;
    let lastTelemetryPushMs = 0;

    const drawMiniSpectrum = (bars: Float32Array, accentHex: string) => {
      const specCanvas = spectrumCanvasRef.current;
      if (!specCanvas) return;
      const ctx = specCanvas.getContext('2d');
      if (!ctx) return;

      const w = specCanvas.width;
      const h = specCanvas.height;
      ctx.clearRect(0, 0, w, h);

      const gap = 1.5;
      const barW = (w - gap * (SPECTRUM_BAR_COUNT - 1)) / SPECTRUM_BAR_COUNT;

      for (let i = 0; i < SPECTRUM_BAR_COUNT; i += 1) {
        const val = bars[i] ?? 0;
        const barH = Math.max(2, val * (h - 2));
        const x = i * (barW + gap);
        const y = h - barH;
        const ratio = i / (SPECTRUM_BAR_COUNT - 1);
        ctx.fillStyle =
          ratio < 0.28
            ? '#fbbf24'
            : ratio < 0.72
              ? accentHex
              : 'rgba(226, 232, 240, 0.9)';
        ctx.fillRect(x, y, barW, barH);
      }
    };

    const tick = (nowMs: number) => {
      const cfg = loopConfigRef.current;
      const sample = engine.sample(nowMs, cfg.bpm);

      smoothedBands = {
        bass: smoothValue(smoothedBands.bass, sample.bands.bass, cfg.smoothing),
        mid: smoothValue(smoothedBands.mid, sample.bands.mid, cfg.smoothing),
        treble: smoothValue(smoothedBands.treble, sample.bands.treble, cfg.smoothing),
        energy: smoothValue(smoothedBands.energy, sample.bands.energy, cfg.smoothing),
      };

      // Beat-drop detection for Auto-VJ crystal switching & subtle visual pop.
      const beat = detectBeatDrop(sample.bands.bass, avgBass, nowMs, lastBeatMs, {
        minThreshold: 0.56,
        spikeRatio: 1.24,
        cooldownMs: 360,
      });
      avgBass = beat.nextAvgBass;
      lastBeatMs = beat.nextLastBeatMs;

      if (beat.isBeatDrop && cfg.autoVj && nowMs - lastAutoVjSwitchMs >= 2600) {
        lastAutoVjSwitchMs = nowMs;
        renderer.triggerBeatDrop(0.75 + beat.intensity * 0.35);
        setPresetIndex((prev) => (prev + 1) % CRYSTAL_PRESETS.length);
      }

      const metrics = renderer.renderFrame(nowMs, smoothedBands, {
        targetBaseK: cfg.targetBaseK,
        primeCount: cfg.primeCount,
        bassSensitivity: cfg.bassSensitivity,
        trailPersistence: cfg.trailPersistence,
        orbitalDrift: cfg.orbitalDrift,
        tilt3d: cfg.tilt3d,
        themeId: cfg.themeId,
      });

      const theme = getGalaxyTheme(cfg.themeId);
      drawMiniSpectrum(sample.bars, theme.accentHex);

      if (nowMs - lastTelemetryPushMs >= 100) {
        lastTelemetryPushMs = nowMs;
        setTelemetry({
          liveK: metrics.liveK,
          fps: metrics.fps,
          bass: smoothedBands.bass,
          mid: smoothedBands.mid,
          treble: smoothedBands.treble,
        });
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
      engine.dispose();
      rendererRef.current = null;
      engineRef.current = null;
    };
  }, []);

  // Global keyboard shortcuts (1-6, Space, B, A, T, H, F, ?, Escape).
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isInput =
        target !== null &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if (event.key === 'Escape') {
        if (mathOpen) {
          setMathOpen(false);
        } else if (hudHidden) {
          setHudHidden(false);
        }
        return;
      }

      if (isInput || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }

      if (event.key === '?') {
        event.preventDefault();
        setMathOpen((prev) => !prev);
        return;
      }

      if (mathOpen) {
        return;
      }

      const preset = getPresetByHotkey(event.key);
      if (preset) {
        const idx = CRYSTAL_PRESETS.findIndex((p) => p.id === preset.id);
        if (idx >= 0) {
          setPresetIndex(idx);
        }
        return;
      }

      const lower = event.key.toLowerCase();
      if (event.code === 'Space') {
        event.preventDefault();
        void handleToggleSynthPlayback();
      } else if (lower === 'b') {
        event.preventDefault();
        triggerBeatDrop();
      } else if (lower === 'a') {
        event.preventDefault();
        setAutoVj((prev) => !prev);
      } else if (lower === 't') {
        event.preventDefault();
        setTilt3d((prev) => !prev);
      } else if (lower === 'h') {
        event.preventDefault();
        setHudHidden((prev) => !prev);
      } else if (lower === 'f') {
        event.preventDefault();
        void handleToggleFullscreen();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mathOpen, hudHidden, handleToggleSynthPlayback, triggerBeatDrop, handleToggleFullscreen]);

  const statusLabel =
    audioMode === 'pulse'
      ? 'Visual Pulse'
      : audioMode === 'synth'
        ? synthPlaying
          ? 'Synth Live'
          : 'Synth Paused'
        : micStatus === 'active'
          ? 'Mic Live'
          : micStatus === 'requesting'
            ? 'Mic Connecting'
            : 'Mic Standby';

  return (
    <div
      className="app-shell"
      style={{ '--accent': activeTheme.accentHex } as React.CSSProperties}
    >
      <canvas
        ref={canvasRef}
        className="galaxy-canvas"
        aria-label="Live music-reactive polar prime number galaxy visualization"
      />

      {hudHidden ? (
        <button
          type="button"
          className="restore-hud-btn"
          onClick={() => setHudHidden(false)}
          title="Restore HUD (H)"
        >
          <Eye size={15} aria-hidden="true" />
          <span>Show HUD</span>
          <kbd>H</kbd>
        </button>
      ) : (
        <>
          <header className="top-hud">
            <div className="brand-telemetry">
              <div className="brand-row">
                <div className="title-cluster">
                  <Sparkles size={18} className="accent-icon" aria-hidden="true" />
                  <h1>Prime Galaxy DJ</h1>
                </div>
                <span
                  className={`status-pill ${
                    audioMode === 'synth' && synthPlaying
                      ? 'status-live'
                      : audioMode === 'mic' && micStatus === 'active'
                        ? 'status-mic'
                        : 'status-pulse'
                  }`}
                >
                  <span className="status-dot" aria-hidden="true" />
                  {statusLabel}
                </span>
                {autoVj && <span className="status-pill status-vj">Auto-VJ</span>}
              </div>

              <div className="telemetry-strip" aria-label="Live galaxy telemetry">
                <div className="telemetry-cell">
                  <span className="telemetry-label">k(t)</span>
                  <span className="telemetry-value">{telemetry.liveK.toFixed(6)}</span>
                </div>
                <div className="telemetry-cell">
                  <span className="telemetry-label">φ(q)</span>
                  <span className="telemetry-value">{activePreset.spokesLabel}</span>
                </div>
                <div className="telemetry-cell">
                  <span className="telemetry-label">Primes</span>
                  <span className="telemetry-value">{primeCount.toLocaleString()}</span>
                </div>
                <div className="telemetry-cell meters-cell">
                  <div className="band-meters" aria-label="Bass, Mid, and Treble meters">
                    <div className="band-meter" title="Bass">
                      <span className="band-tag">B</span>
                      <span className="band-track">
                        <span
                          className="band-fill band-bass"
                          style={{ width: `${Math.round(telemetry.bass * 100)}%` }}
                        />
                      </span>
                    </div>
                    <div className="band-meter" title="Mid">
                      <span className="band-tag">M</span>
                      <span className="band-track">
                        <span
                          className="band-fill band-mid"
                          style={{ width: `${Math.round(telemetry.mid * 100)}%` }}
                        />
                      </span>
                    </div>
                    <div className="band-meter" title="Treble">
                      <span className="band-tag">T</span>
                      <span className="band-track">
                        <span
                          className="band-fill band-treble"
                          style={{ width: `${Math.round(telemetry.treble * 100)}%` }}
                        />
                      </span>
                    </div>
                  </div>
                </div>
                <div className="telemetry-cell spectrum-cell" title="Live 24-bar FFT spectrum">
                  <canvas
                    ref={spectrumCanvasRef}
                    width={96}
                    height={22}
                    className="mini-spectrum-canvas"
                    aria-hidden="true"
                  />
                </div>
                <div className="telemetry-cell fps-cell">
                  <span className="telemetry-label">FPS</span>
                  <span className="telemetry-value">{telemetry.fps}</span>
                </div>
              </div>
            </div>

            <div className="top-actions" role="toolbar" aria-label="Visual actions">
              <div className="theme-switcher" role="group" aria-label="Color palette">
                {GALAXY_THEMES.map((theme) => {
                  const selected = theme.id === themeId;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      className={`theme-dot-btn ${selected ? 'is-active' : ''}`}
                      onClick={() => setThemeId(theme.id)}
                      title={theme.name}
                      aria-label={`Theme: ${theme.name}`}
                      aria-pressed={selected}
                    >
                      <span
                        className="theme-dot"
                        style={{
                          background: `linear-gradient(135deg, ${theme.swatch[0]}, ${theme.swatch[1]} 55%, ${theme.swatch[2]})`,
                        }}
                      />
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                className={`action-btn ${isRecording ? 'is-recording' : ''}`}
                onClick={handleToggleRecord}
                disabled={!recordingSupported}
                title={
                  recordingSupported
                    ? isRecording
                      ? 'Stop recording WebM clip'
                      : 'Record 15-second WebM video clip'
                    : 'WebM canvas recording is not supported in this browser'
                }
              >
                {isRecording ? <Square size={14} /> : <Video size={14} />}
                <span className="btn-label">
                  {isRecording ? `REC ${recordRemainingSec}s` : 'Rec 15s'}
                </span>
              </button>

              <button
                type="button"
                className="icon-btn"
                onClick={() => setHudHidden(true)}
                title="Hide HUD (H)"
                aria-label="Hide HUD"
              >
                <EyeOff size={16} />
              </button>

              <button
                type="button"
                className="icon-btn"
                onClick={() => void handleToggleFullscreen()}
                title="Fullscreen (F)"
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              >
                {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              </button>

              <button
                type="button"
                className="icon-btn"
                onClick={() => setMathOpen(true)}
                title="Math Primer & Shortcuts (?)"
                aria-label="Math Primer and Shortcuts"
              >
                <HelpCircle size={16} />
              </button>
            </div>
          </header>

          <aside className={`dj-deck ${deckOpen ? 'is-open' : 'is-collapsed'}`}>
            <div className="deck-handle-bar">
              <div className="deck-summary">
                <span className="deck-preset-name">
                  {activePreset.name}{' '}
                  <span className="deck-preset-meta">
                    ({activePreset.shortLabel} · {activePreset.spokesLabel})
                  </span>
                </span>
                <span className="deck-vibe">{activePreset.vibe}</span>
              </div>
              <button
                type="button"
                className="deck-toggle-btn"
                onClick={() => setDeckOpen((prev) => !prev)}
                aria-expanded={deckOpen}
              >
                <span>{deckOpen ? 'Collapse Deck' : 'Open DJ Deck'}</span>
                {deckOpen ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
              </button>
            </div>

            {deckOpen && (
              <div className="deck-grid">
                {/* Module 1: Audio Source & Beat Synthesizer */}
                <section className="deck-module" aria-label="Audio Source">
                  <div className="module-header">
                    <span className="module-title">Audio Source</span>
                    <span className="module-badge">{bpm} BPM</span>
                  </div>

                  <div className="segmented-control" role="tablist" aria-label="Audio input mode">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={audioMode === 'pulse'}
                      className={`seg-btn ${audioMode === 'pulse' ? 'is-active' : ''}`}
                      onClick={() => void handleSelectMode('pulse')}
                    >
                      <Activity size={13} aria-hidden="true" />
                      <span>Visual Pulse</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={audioMode === 'synth'}
                      className={`seg-btn ${audioMode === 'synth' ? 'is-active' : ''}`}
                      onClick={() => void handleSelectMode('synth')}
                    >
                      <Radio size={13} aria-hidden="true" />
                      <span>DJ Synth</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={audioMode === 'mic'}
                      className={`seg-btn ${audioMode === 'mic' ? 'is-active' : ''}`}
                      onClick={() => void handleSelectMode('mic')}
                    >
                      <Mic size={13} aria-hidden="true" />
                      <span>Live Mic</span>
                    </button>
                  </div>

                  {audioMode === 'synth' && (
                    <div className="synth-controls">
                      <div className="synth-row">
                        <button
                          type="button"
                          className={`play-btn ${synthPlaying ? 'is-playing' : ''}`}
                          onClick={() => void handleToggleSynthPlayback()}
                        >
                          {synthPlaying ? <Pause size={14} /> : <Play size={14} />}
                          <span>{synthPlaying ? 'Pause' : 'Play'}</span>
                        </button>

                        <select
                          className="groove-select"
                          aria-label="Select DJ synth groove"
                          value={grooveId}
                          onChange={(e) => handleGrooveChange(e.target.value as GrooveId)}
                        >
                          {GROOVES.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <label className="slider-row">
                        <span className="slider-label">Tempo</span>
                        <input
                          type="range"
                          min={70}
                          max={180}
                          step={1}
                          value={bpm}
                          onChange={(e) => handleBpmChange(Number(e.target.value))}
                        />
                        <span className="slider-val">{bpm}</span>
                      </label>
                    </div>
                  )}

                  {audioMode === 'pulse' && (
                    <div className="synth-controls">
                      <label className="slider-row">
                        <span className="slider-label">Pulse BPM</span>
                        <input
                          type="range"
                          min={70}
                          max={180}
                          step={1}
                          value={bpm}
                          onChange={(e) => handleBpmChange(Number(e.target.value))}
                        />
                        <span className="slider-val">{bpm}</span>
                      </label>
                      <p className="mode-hint">
                        Silent demo envelope active — click <strong>DJ Synth</strong> or press{' '}
                        <kbd>Space</kbd> for live Web Audio sound.
                      </p>
                    </div>
                  )}

                  {audioMode === 'mic' && (
                    <div className="mic-panel">
                      <div className="mic-status-row">
                        <span className={`mic-dot mic-${micStatus}`} aria-hidden="true" />
                        <span className="mic-status-text">
                          {micStatus === 'active'
                            ? 'Listening to live microphone / loopback FFT'
                            : micStatus === 'requesting'
                              ? 'Requesting microphone permission...'
                              : micStatus === 'denied'
                                ? 'Microphone access denied'
                                : micStatus === 'unsupported'
                                  ? 'Microphone API unavailable'
                                  : 'Microphone standby'}
                        </span>
                        {micStatus !== 'active' && (
                          <button
                            type="button"
                            className="mini-btn"
                            onClick={() => void handleSelectMode('mic')}
                          >
                            <Mic size={12} />
                            Retry
                          </button>
                        )}
                        {micStatus === 'active' && (
                          <button
                            type="button"
                            className="mini-btn"
                            onClick={() => void handleSelectMode('pulse')}
                          >
                            <MicOff size={12} />
                            Stop
                          </button>
                        )}
                      </div>
                      {micError && (
                        <p className="mic-error" role="alert">
                          {micError}
                        </p>
                      )}
                    </div>
                  )}
                </section>

                {/* Module 2: Crystal Performance Pads */}
                <section className="deck-module" aria-label="Crystal Presets">
                  <div className="module-header">
                    <span className="module-title">Crystal Pads</span>
                    <div className="pad-toggles">
                      <button
                        type="button"
                        className={`pill-toggle ${autoVj ? 'is-on' : ''}`}
                        onClick={() => setAutoVj((prev) => !prev)}
                        aria-pressed={autoVj}
                        title="Auto-switch crystals on major beat drops (A)"
                      >
                        <Sparkles size={12} aria-hidden="true" />
                        <span>Auto-VJ</span>
                      </button>
                      <button
                        type="button"
                        className={`pill-toggle ${tilt3d ? 'is-on' : ''}`}
                        onClick={() => setTilt3d((prev) => !prev)}
                        aria-pressed={tilt3d}
                        title="Toggle subtle 3D depth tilt (T)"
                      >
                        <Box size={12} aria-hidden="true" />
                        <span>3D Tilt</span>
                      </button>
                    </div>
                  </div>

                  <div className="crystal-pad-grid">
                    {CRYSTAL_PRESETS.map((preset, idx) => {
                      const active = idx === presetIndex;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          className={`crystal-pad ${active ? 'is-active' : ''}`}
                          onClick={() => setPresetIndex(idx)}
                          aria-pressed={active}
                          title={`${preset.name} — ${preset.vibe} (Key ${preset.hotkey})`}
                        >
                          <span className="pad-top">
                            <span className="pad-q">{preset.shortLabel}</span>
                            <kbd className="pad-key">{preset.hotkey}</kbd>
                          </span>
                          <span className="pad-spokes">{preset.spokesLabel}</span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    className={`beat-drop-btn ${beatFlashUi ? 'is-firing' : ''}`}
                    onClick={triggerBeatDrop}
                    title="Inject radial bass detune impulse (B)"
                  >
                    <Zap size={15} aria-hidden="true" />
                    <span>Beat Drop!</span>
                    <kbd>B</kbd>
                  </button>
                </section>

                {/* Module 3: Visual Engine Tuning */}
                <section className="deck-module" aria-label="Visual Tuning">
                  <div className="module-header">
                    <span className="module-title">Galaxy Engine</span>
                    <div className="prime-pills" role="group" aria-label="Active prime count">
                      {PRIME_COUNT_OPTIONS.map((count) => (
                        <button
                          key={count}
                          type="button"
                          className={`prime-pill ${primeCount === count ? 'is-active' : ''}`}
                          onClick={() => setPrimeCount(count)}
                          aria-pressed={primeCount === count}
                        >
                          {formatPrimeOption(count)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="sliders-stack">
                    <label className="slider-row">
                      <span className="slider-label">Bass Detune</span>
                      <input
                        type="range"
                        min={0}
                        max={2.4}
                        step={0.05}
                        value={bassSensitivity}
                        onChange={(e) => setBassSensitivity(Number(e.target.value))}
                      />
                      <span className="slider-val">{bassSensitivity.toFixed(2)}×</span>
                    </label>

                    <label className="slider-row">
                      <span className="slider-label">Trail Glow</span>
                      <input
                        type="range"
                        min={0}
                        max={0.92}
                        step={0.02}
                        value={trailPersistence}
                        onChange={(e) => setTrailPersistence(Number(e.target.value))}
                      />
                      <span className="slider-val">{Math.round(trailPersistence * 100)}%</span>
                    </label>

                    <label className="slider-row">
                      <span className="slider-label">Smoothing</span>
                      <input
                        type="range"
                        min={0.1}
                        max={0.94}
                        step={0.02}
                        value={smoothing}
                        onChange={(e) => setSmoothing(Number(e.target.value))}
                      />
                      <span className="slider-val">{Math.round(smoothing * 100)}%</span>
                    </label>

                    <label className="slider-row">
                      <span className="slider-label">Orbital Drift</span>
                      <input
                        type="range"
                        min={-0.35}
                        max={0.35}
                        step={0.01}
                        value={orbitalDrift}
                        onChange={(e) => setOrbitalDrift(Number(e.target.value))}
                      />
                      <span className="slider-val">{orbitalDrift.toFixed(2)}</span>
                    </label>
                  </div>
                </section>
              </div>
            )}
          </aside>
        </>
      )}

      {toastMessage && (
        <div className="toast-banner" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}

      <MathModal open={mathOpen} onClose={() => setMathOpen(false)} />
    </div>
  );
}

export default App;
