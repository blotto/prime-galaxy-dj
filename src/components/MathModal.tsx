import { useEffect } from 'react';
import { ExternalLink, Keyboard, Sparkles, X } from 'lucide-react';
import { CRYSTAL_PRESETS } from '../core/primes';

interface MathModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

const PRIME_STUDIO_URL =
  'https://prime-studio-523750734001.us-east1.run.app/build/music-reactive-dj-galaxy';

const SHORTCUTS: readonly { readonly key: string; readonly action: string }[] = [
  { key: '1 – 6', action: 'Switch polar crystal preset (q = 6, 12, 30, 44, 210, k = 1)' },
  { key: 'Space', action: 'Play / Pause built-in Web Audio DJ Synth' },
  { key: 'B', action: 'Trigger Beat Drop radial whip impulse' },
  { key: 'A', action: 'Toggle Auto-VJ crystal switching on beat drops' },
  { key: 'T', action: 'Toggle subtle 3D depth tilt' },
  { key: 'H', action: 'Hide / Show HUD for pure fullscreen VJ mode' },
  { key: 'F', action: 'Toggle browser Fullscreen' },
  { key: '?', action: 'Open / Close this Math Primer & Shortcuts guide' },
  { key: 'Esc', action: 'Close modal or restore hidden HUD' },
];

export function MathModal({ open, onClose }: MathModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="math-modal-title"
      >
        <div className="modal-header">
          <div className="modal-title-group">
            <Sparkles size={18} className="accent-icon" aria-hidden="true" />
            <h2 id="math-modal-title">Math Primer &amp; Performance Shortcuts</h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <section className="modal-section">
            <h3>How Prime Numbers Become a DJ Galaxy</h3>
            <div className="formula-card" aria-label="Polar coordinate equation">
              <code>r = √p</code>
              <span className="formula-sep">·</span>
              <code>θ = k(t) · p</code>
              <span className="formula-sep">·</span>
              <code>k(t) = 2π / q + Δk(t)</code>
            </div>
            <p>
              Every glowing star on screen is a prime number <code>p</code> plotted in
              polar coordinates. When the angle multiplier is locked to{' '}
              <code>k = 2π / q</code>, every prime larger than <code>q</code> must be
              coprime to <code>q</code> — meaning it lands exclusively in the{' '}
              <strong>Euler totient φ(q)</strong> reduced residue classes modulo{' '}
              <code>q</code>, carving exactly <code>φ(q)</code> razor-sharp cosmic spokes.
            </p>
            <p>
              On every bass kick, real-time Web Audio FFT energy injects a tiny micro-radian
              detune <code>Δk(t)</code>. Because <code>p</code> grows up to{' '}
              <code>611,953</code>, even <code>Δk ≈ 0.0001</code> twists the outer stars
              through full spiral arcs while the inner core stays anchored — snapping right
              back into crystalline geometry between beats.
            </p>
          </section>

          <section className="modal-section">
            <h3>Curated Crystal Presets</h3>
            <div className="preset-math-grid">
              {CRYSTAL_PRESETS.map((preset) => (
                <div key={preset.id} className="preset-math-item">
                  <div className="preset-math-top">
                    <span className="kbd-badge">{preset.hotkey}</span>
                    <strong>{preset.name}</strong>
                    <span className="muted-tag">
                      {preset.shortLabel} · {preset.spokesLabel}
                    </span>
                  </div>
                  <p className="preset-math-vibe">{preset.vibe}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="modal-section">
            <h3 className="section-heading-icon">
              <Keyboard size={15} aria-hidden="true" />
              Keyboard Performance Controls
            </h3>
            <div className="shortcuts-grid">
              {SHORTCUTS.map((item) => (
                <div key={item.key} className="shortcut-row">
                  <kbd className="kbd-badge">{item.key}</kbd>
                  <span>{item.action}</span>
                </div>
              ))}
            </div>
          </section>

          <footer className="modal-footer">
            <span className="footer-note">
              Inspired by Prime Studio&apos;s Polar Prime Galaxy exhibit.
            </span>
            <a
              href={PRIME_STUDIO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="studio-link"
            >
              Explore Prime Studio
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          </footer>
        </div>
      </div>
    </div>
  );
}
