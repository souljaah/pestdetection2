import { useEffect } from 'react';

/**
 * Decorative background behind every page: a drifting aurora, a perspective "field rows" grid,
 * topographic contour lines, rising pollen, a slow sensor scan and film grain.
 * A radar sweeps the bottom-right corner, and a soft light follows the pointer, both on the
 * background and on the panel under it (CSS variables only: no re-renders).
 * Purely visual: fixed, aria-hidden and click-through. Motion stops under prefers-reduced-motion.
 */

const PANEL = 'main .rounded-xl';

function usePointerLight() {
  useEffect(() => {
    const root = document.documentElement;
    let frame = 0;
    let last: { x: number; y: number; target: EventTarget | null } | null = null;
    let lit: HTMLElement | null = null;
    const apply = () => {
      frame = 0;
      if (!last) return;
      root.style.setProperty('--cx', `${last.x}px`);
      root.style.setProperty('--cy', `${last.y}px`);
      const panel = last.target instanceof Element ? (last.target.closest(PANEL) as HTMLElement | null) : null;
      if (lit && lit !== panel) {
        lit.style.removeProperty('--mx');
        lit.style.removeProperty('--my');
      }
      if (panel) {
        const r = panel.getBoundingClientRect();
        panel.style.setProperty('--mx', `${last.x - r.left}px`);
        panel.style.setProperty('--my', `${last.y - r.top}px`);
      }
      lit = panel;
    };
    const onMove = (e: PointerEvent) => {
      last = { x: e.clientX, y: e.clientY, target: e.target };
      if (!frame) frame = requestAnimationFrame(apply);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      cancelAnimationFrame(frame);
    };
  }, []);
}

// Fixed "pest blips" on the radar, lit as the sweep passes
const BLIPS = [
  { x: 62, y: 30, delay: 0.9 },
  { x: 30, y: 58, delay: 3.1 },
  { x: 72, y: 66, delay: 2.2 },
  { x: 44, y: 22, delay: 0.3 },
];

// Deterministic pseudo-random values so the particles are stable between renders
const rand = (seed: number) => {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
};

const PARTICLES = Array.from({ length: 26 }, (_, i) => ({
  left: rand(i + 1) * 100,
  size: 1.5 + rand(i + 40) * 2.5,
  duration: 16 + rand(i + 80) * 18,
  delay: -rand(i + 120) * 30,
  drift: (rand(i + 160) - 0.5) * 80,
  hue: rand(i + 200) > 0.75 ? '#a3e635' : '#4ade80',
}));

// Concentric, slightly irregular rings, like a terrain map of the field
function contourPath(r: number, wobble: number, phase: number) {
  const points = 72;
  let d = '';
  for (let i = 0; i <= points; i++) {
    const a = (i / points) * Math.PI * 2;
    const rr = r + Math.sin(a * 3 + phase) * wobble + Math.cos(a * 5 + phase * 1.7) * wobble * 0.5;
    const x = 300 + Math.cos(a) * rr;
    const y = 300 + Math.sin(a) * rr * 0.82;
    d += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return `${d}Z`;
}
const CONTOURS = Array.from({ length: 9 }, (_, i) => contourPath(40 + i * 30, 6 + i * 1.6, i * 0.45));

export default function Backdrop() {
  usePointerLight();
  return (
    <div className="backdrop" aria-hidden="true">
      <div className="backdrop-spotlight" />
      <div className="backdrop-aurora backdrop-aurora-a" />
      <div className="backdrop-aurora backdrop-aurora-b" />
      <div className="backdrop-aurora backdrop-aurora-c" />

      <div className="backdrop-grid" />

      <div className="backdrop-field">
        <div className="backdrop-field-plane" />
      </div>

      <svg className="backdrop-contours" viewBox="0 0 600 600" fill="none">
        {CONTOURS.map((d, i) => (
          <path key={i} d={d} stroke="#4ade80" strokeWidth={i % 3 === 0 ? 1.1 : 0.6} strokeOpacity={0.5 - i * 0.04} />
        ))}
      </svg>
      <svg className="backdrop-contours backdrop-contours-b" viewBox="0 0 600 600" fill="none">
        {CONTOURS.slice(0, 7).map((d, i) => (
          <path key={i} d={d} stroke="#2dd4bf" strokeWidth={0.6} strokeOpacity={0.45 - i * 0.05} />
        ))}
      </svg>

      <div className="backdrop-radar">
        <div className="backdrop-radar-sweep" />
        {BLIPS.map((b, i) => (
          <span key={i} style={{ left: `${b.x}%`, top: `${b.y}%`, animationDelay: `${b.delay}s` }} />
        ))}
      </div>

      <div className="backdrop-particles">
        {PARTICLES.map((p, i) => (
          <span
            key={i}
            style={{
              left: `${p.left}%`,
              width: p.size,
              height: p.size,
              background: p.hue,
              boxShadow: `0 0 ${p.size * 4}px ${p.hue}`,
              animationDuration: `${p.duration}s`,
              animationDelay: `${p.delay}s`,
              ['--drift' as string]: `${p.drift}px`,
            }}
          />
        ))}
      </div>

      <div className="backdrop-scan" />
      <div className="backdrop-grain" />
      <div className="backdrop-vignette" />
    </div>
  );
}
