import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * Moving objects for the decorative background (rendered next to Backdrop in App.tsx): a spray drone that
 * glides across now and then, flying bugs, whiteflies, hopping grasshoppers and drifting leaves.
 * Faint, behind every panel. Tapping a pest where no panel covers it sprays it with water and kills
 * it (a new one comes back a few seconds later). They keep moving under prefers-reduced-motion.
 */

function Drone() {
  const rotors = [
    [14, 14],
    [50, 14],
    [14, 50],
    [50, 50],
  ];
  return (
    <svg viewBox="0 0 64 64" width="100%" height="100%" fill="none">
      {/* arms */}
      <path d="M14 14 L50 50 M50 14 L14 50" stroke="#4ade80" strokeWidth="2.2" strokeLinecap="round" />
      {/* rotors */}
      {rotors.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="10" stroke="#4ade80" strokeOpacity="0.35" strokeWidth="1" />
          <g className="mover-rotor">
            <ellipse cx={x} cy={y} rx="10" ry="1.6" fill="#86efac" fillOpacity="0.55" />
            <ellipse cx={x} cy={y} rx="1.6" ry="10" fill="#86efac" fillOpacity="0.25" />
          </g>
          <circle cx={x} cy={y} r="1.8" fill="#4ade80" />
        </g>
      ))}
      {/* body with its spray tank */}
      <rect x="23" y="23" width="18" height="18" rx="5" fill="#0d2115" stroke="#4ade80" strokeWidth="1.6" />
      <circle cx="32" cy="32" r="4" fill="#22c55e" fillOpacity="0.45" stroke="#86efac" strokeWidth="0.8" />
      {/* navigation lights */}
      <circle className="mover-light" cx="39" cy="25" r="1.6" fill="#ef4444" />
      <circle className="mover-light mover-light-b" cx="39" cy="39" r="1.6" fill="#22c55e" />
    </svg>
  );
}

function Bug() {
  return (
    <svg viewBox="0 0 32 24" width="100%" height="100%" fill="none">
      {/* wings */}
      <ellipse className="mover-wing" cx="13" cy="7" rx="7" ry="4.5" fill="#bbf7d0" fillOpacity="0.35" stroke="#86efac" strokeOpacity="0.6" strokeWidth="0.6" />
      <ellipse className="mover-wing mover-wing-b" cx="13" cy="17" rx="7" ry="4.5" fill="#bbf7d0" fillOpacity="0.35" stroke="#86efac" strokeOpacity="0.6" strokeWidth="0.6" />
      {/* body and head (facing right) */}
      <ellipse cx="14" cy="12" rx="8" ry="3.6" fill="#4ade80" fillOpacity="0.8" />
      <circle cx="23.5" cy="12" r="2.6" fill="#4ade80" />
      <path d="M25 10.5 L29 7.5 M25 13.5 L29 16.5" stroke="#86efac" strokeWidth="0.7" strokeLinecap="round" />
    </svg>
  );
}

function Leaf() {
  return (
    <svg viewBox="0 0 24 24" width="100%" height="100%" fill="none">
      <path d="M4 20 C4 9 11 3 21 3 C21 13 15 20 4 20 Z" fill="#4ade80" fillOpacity="0.35" stroke="#86efac" strokeOpacity="0.7" strokeWidth="0.8" />
      <path d="M4 20 C9 14 13 10 18 6" stroke="#86efac" strokeOpacity="0.7" strokeWidth="0.7" strokeLinecap="round" />
    </svg>
  );
}

function Whitefly() {
  return (
    <svg viewBox="0 0 24 20" width="100%" height="100%" fill="none">
      {/* wings (head on the right) */}
      <path className="mover-wing" d="M14 9C11 2.2 5.2 1.6 3.4 4.6 3.9 8 9 9.6 14 9Z" fill="#f8fafc" fillOpacity="0.85" stroke="#e2e8f0" strokeWidth="0.5" />
      <path className="mover-wing mover-wing-b" d="M14 11c-3 6.8-8.8 7.4-10.6 4.4.5-3.4 5.6-5 10.6-4.4Z" fill="#f8fafc" fillOpacity="0.85" stroke="#e2e8f0" strokeWidth="0.5" />
      <ellipse cx="13.5" cy="10" rx="5" ry="1.9" fill="#fde68a" />
      <circle cx="18.8" cy="10" r="1.6" fill="#fcd34d" />
      <circle cx="19.5" cy="9.3" r="0.45" fill="#7f1d1d" />
      <path d="M20 9 22.5 6.8M20 11l2.5 2.2" stroke="#fef3c7" strokeWidth="0.5" strokeLinecap="round" />
    </svg>
  );
}

function Grasshopper() {
  return (
    <svg viewBox="0 0 40 24" width="100%" height="100%" fill="none">
      {/* side view, head on the right */}
      <path d="M21 13C17 9 13 6.2 10.5 5.5" stroke="#4d7c0f" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M10.5 5.5 14 18l2.6.5M27 15l1 4 2 .5M24 15.5l-.5 4 2 .5" stroke="#65a30d" strokeWidth="0.9" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 13c4-4 16-4 22-2 3 1 4 3 1 4.5-7 1.5-18 1.5-23-2.5Z" fill="#65a30d" />
      <path d="M12 12c6-2 12-1.5 16-.5" stroke="#365314" strokeWidth="0.7" strokeLinecap="round" />
      <path d="M30 10.5c3-1 6 .5 5.5 3-.5 2-3.5 2.3-5 1.5Z" fill="#84cc16" />
      <circle cx="33.4" cy="12" r="0.9" fill="#1a2e05" />
      <path d="M33 10.2c2-4.2 4-6.2 6-6.7" stroke="#a3e635" strokeWidth="0.6" strokeLinecap="round" />
    </svg>
  );
}

type PestKind = 'fly' | 'whitefly' | 'hopper';

function PestPicture({ kind }: { kind: PestKind }) {
  if (kind === 'whitefly') return <Whitefly />;
  if (kind === 'hopper') return <Grasshopper />;
  return <Bug />;
}

// top / size in vh and px, duration and delay in seconds (negative delay = already on its way)
const DRONES = [
  { top: 14, size: 70, duration: 46, delay: -8, reverse: false },
  { top: 58, size: 48, duration: 64, delay: -40, reverse: true },
];

const BUGS = [
  { top: 22, size: 22, duration: 30, delay: -4, wobble: 3.2, reverse: false },
  { top: 41, size: 16, duration: 38, delay: -21, wobble: 2.4, reverse: true },
  { top: 67, size: 19, duration: 34, delay: -12, wobble: 2.8, reverse: false },
  { top: 80, size: 14, duration: 44, delay: -33, wobble: 2.1, reverse: true },
  { top: 33, size: 13, duration: 52, delay: -45, wobble: 3.6, reverse: false },
];

const LEAVES = [
  { left: 18, size: 22, duration: 26, delay: -6, sway: 5 },
  { left: 63, size: 17, duration: 34, delay: -20, sway: 6.5 },
  { left: 86, size: 20, duration: 30, delay: -14, sway: 4.4 },
];

const WHITEFLIES = [
  { top: 12, size: 20, duration: 36, delay: -10, wobble: 2.6, reverse: true },
  { top: 48, size: 17, duration: 42, delay: -28, wobble: 3.1, reverse: false },
  { top: 73, size: 22, duration: 33, delay: -5, wobble: 2.3, reverse: true },
  { top: 27, size: 15, duration: 48, delay: -37, wobble: 3.4, reverse: false },
  { top: 88, size: 18, duration: 40, delay: -19, wobble: 2.9, reverse: false },
];

const HOPPERS = [
  { top: 91, size: 40, duration: 58, delay: -14, hop: 1.7, reverse: false },
  { top: 84, size: 32, duration: 66, delay: -41, hop: 1.4, reverse: true },
  { top: 62, size: 28, duration: 72, delay: -60, hop: 1.9, reverse: false },
];

/* ---------------------- tap a pest: water spray kills it ---------------------- */
// Pests are behind the pages, so taps are checked on the document: a pest is hit when nothing
// solid (a panel, the header, the sidebar, a button...) covers it at that point.
const INTERACTIVE = 'button, a, input, select, textarea, label, summary, video, img, canvas, iframe, [role="button"], [contenteditable="true"]';
const HIT_RADIUS = 18; // px around a pest's middle that count as a hit (small pests are hard to tap)
const RESPAWN_MS = 6500;
const KILL_MS = 2100;

function coveredAt(x: number, y: number): boolean {
  for (const el of document.elementsFromPoint(x, y)) {
    if (!(el instanceof Element) || el.closest('.backdrop-movers, .backdrop')) continue;
    if (!el.closest('main, header, aside, nav, [role="dialog"]')) continue; // page wrappers below the pests
    if (el.matches(INTERACTIVE) || el.closest(INTERACTIVE)) return true;
    const style = getComputedStyle(el);
    const bg = style.backgroundColor;
    if (bg && bg !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(bg)) return true;
    if (style.backgroundImage && style.backgroundImage !== 'none') return true;
  }
  return false;
}

type Kill = {
  id: number;
  kind: PestKind;
  x: number; // pest middle
  y: number;
  w: number;
  h: number;
  reverse: boolean;
  nx: number; // spray nozzle
  ny: number;
  angle: number; // degrees, nozzle -> pest
  length: number;
};

// Splash drops thrown up from the impact: sideways distance, how high they rise, where they land
const CROWN_DROPS = Array.from({ length: 14 }, (_, i) => {
  const side = (i / 14) * 2 - 1 + (i % 2 ? 0.05 : -0.05);
  return {
    dx: side * (26 + (i % 4) * 7),
    up: -(18 + ((i * 7) % 5) * 6),
    down: 14 + ((i * 3) % 4) * 6,
    size: 3 + (i % 3),
    delay: 0.22 + (i % 5) * 0.02,
  };
});

// Beads of water riding along the jet: offset across the stream and when they start
const JET_BEADS = Array.from({ length: 16 }, (_, i) => ({
  off: ((i * 5) % 9) - 4,
  size: 2.5 + (i % 3),
  delay: -(i / 16) * 0.32,
}));

/** A water jet from a metal nozzle (at k.nx, k.ny) to the pest: a shaded, rippling stream with beads. */
function WaterJet({ kill: k }: { kill: Kill }) {
  const L = Math.max(10, k.length);
  const id = `jet-${k.id}`;
  return (
    <div className="water-jet" style={{ left: k.nx, top: k.ny, width: L, rotate: `${k.angle}deg`, ['--len' as string]: `${L}px` }}>
      <div className="water-nozzle" />
      <span className="water-puff" />
      <svg className="water-stream" width={L} height="40" viewBox={`0 0 ${L} 40`}>
        <defs>
          {/* across the stream: transparent edges, blue sides, bright core = a round, 3D-looking stream */}
          <linearGradient id={`${id}-body`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0284c7" stopOpacity="0" />
            <stop offset="0.22" stopColor="#38bdf8" stopOpacity="0.55" />
            <stop offset="0.42" stopColor="#e0f2fe" stopOpacity="0.95" />
            <stop offset="0.5" stopColor="#ffffff" />
            <stop offset="0.7" stopColor="#7dd3fc" stopOpacity="0.7" />
            <stop offset="1" stopColor="#075985" stopOpacity="0" />
          </linearGradient>
          <filter id={`${id}-wave`} x="-5%" y="-60%" width="110%" height="220%">
            <feTurbulence type="fractalNoise" baseFrequency="0.05 0.3" numOctaves="2" seed={k.id % 50}>
              <animate attributeName="baseFrequency" dur="0.5s" values="0.05 0.3;0.07 0.45;0.05 0.3" repeatCount="indefinite" />
            </feTurbulence>
            <feDisplacementMap in="SourceGraphic" scale="3.5" />
          </filter>
        </defs>
        <g filter={`url(#${id}-wave)`}>
          <path d={`M0 18.3 C${L * 0.4} 17.4 ${L * 0.75} 15.6 ${L} 13.5 L${L} 26.5 C${L * 0.75} 24.4 ${L * 0.4} 22.6 0 21.7 Z`} fill={`url(#${id}-body)`} />
          <path className="water-streak" d={`M0 19.5 C${L * 0.5} 19 ${L * 0.8} 18.4 ${L} 17.8`} stroke="#ffffff" strokeOpacity="0.9" strokeWidth="1.1" strokeLinecap="round" strokeDasharray="16 24" />
          <path className="water-streak water-streak-b" d={`M0 20.6 C${L * 0.5} 21.2 ${L * 0.8} 22 ${L} 22.6`} stroke="#bae6fd" strokeOpacity="0.7" strokeWidth="0.8" strokeLinecap="round" strokeDasharray="7 31" />
        </g>
      </svg>
      {JET_BEADS.map((b, i) => (
        <span key={i} className="water-bead"
          style={{ width: b.size, height: b.size, ['--off' as string]: `${b.off}px`, animationDelay: `${b.delay}s` }} />
      ))}
    </div>
  );
}

// How a tapped pest is taken out: 'aim' = sniper scope, 'water' = the water spray (WaterJet)
const SHOT: 'aim' | 'water' = 'aim';

/**
 * Sniper aim on a tapped pest: the screen darkens like a scope view, a red reticle spins in and
 * locks on, fires (flash and recoil) and a hit marker shows. Drawn above the pages (portal) and
 * click-through.
 */
function SniperAim({ kill: k }: { kill: Kill }) {
  const range = 12 + ((k.id * 37) % 60); // a made-up range for the readout
  return createPortal(
    <div className="aim" aria-hidden="true" style={{ ['--x' as string]: `${k.x}px`, ['--y' as string]: `${k.y}px` }}>
      <div className="aim-scope" />
      <div className="aim-reticle" style={{ left: k.x, top: k.y }}>
        <svg viewBox="-60 -60 120 120" width="120" height="120" fill="none">
          {/* scope ring with tick marks */}
          <circle r="46" stroke="#f87171" strokeWidth="1.4" />
          <circle r="49" stroke="#f87171" strokeOpacity="0.35" strokeWidth="0.8" />
          {Array.from({ length: 24 }, (_, i) => {
            const a = (i / 24) * Math.PI * 2;
            const inner = i % 6 === 0 ? 40 : 43;
            return <line key={i} x1={Math.cos(a) * inner} y1={Math.sin(a) * inner} x2={Math.cos(a) * 46} y2={Math.sin(a) * 46}
              stroke="#f87171" strokeWidth={i % 6 === 0 ? 1.4 : 0.7} />;
          })}
          {/* crosshair: thick outer posts, thin inner lines, a gap in the middle */}
          <path d="M-46 0H-34M34 0H46M0 -46V-34M0 34V46" stroke="#f87171" strokeWidth="3" strokeLinecap="square" />
          <path d="M-34 0H-6M6 0H34M0 -34V-6M0 6V34" stroke="#fca5a5" strokeWidth="0.9" />
          {/* range dots */}
          {[-26, -18, -12, 12, 18, 26].map(d => (
            <g key={d} fill="#fca5a5">
              <circle cx={d} cy="0" r="0.9" />
              <circle cx="0" cy={d} r="0.9" />
            </g>
          ))}
          <circle r="16" stroke="#fca5a5" strokeOpacity="0.6" strokeWidth="0.6" strokeDasharray="2 3" />
          <circle className="aim-dot" r="1.6" fill="#ef4444" />
          <text className="aim-text" x="20" y="-24" fill="#fca5a5" fontSize="6" fontFamily="JetBrains Mono, monospace" letterSpacing="0.5">LOCKED</text>
          <text className="aim-text" x="20" y="31" fill="#fca5a5" fontSize="5" fontFamily="JetBrains Mono, monospace">{range}m</text>
        </svg>
      </div>
      <div className="aim-flash" style={{ left: k.x, top: k.y }} />
      <svg className="aim-hit" style={{ left: k.x, top: k.y }} viewBox="-12 -12 24 24" width="24" height="24" fill="none">
        <path d="M-9 -9-4-4M9 -9 4-4M-9 9-4 4M9 9 4 4" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </div>,
    document.body,
  );
}

export default function BackdropMovers() {
  const pestRefs = useRef(new Map<string, { el: HTMLDivElement; kind: PestKind; reverse: boolean }>());
  const hiddenRef = useRef(new Set<string>());
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const [kills, setKills] = useState<Kill[]>([]);

  const pestRef = (key: string, kind: PestKind, reverse: boolean) => (el: HTMLDivElement | null) => {
    if (el) pestRefs.current.set(key, { el, kind, reverse });
    else pestRefs.current.delete(key);
  };

  useEffect(() => {
    const timers: number[] = [];
    let nextId = 1;

    const pestAt = (x: number, y: number) => {
      let best: { key: string; rect: DOMRect; kind: PestKind; reverse: boolean; d: number } | null = null;
      pestRefs.current.forEach(({ el, kind, reverse }, key) => {
        if (hiddenRef.current.has(key)) return;
        const rect = el.getBoundingClientRect();
        if (!rect.width) return;
        const dx = Math.abs(x - (rect.left + rect.width / 2));
        const dy = Math.abs(y - (rect.top + rect.height / 2));
        if (dx > Math.max(rect.width / 2, HIT_RADIUS) || dy > Math.max(rect.height / 2, HIT_RADIUS)) return;
        const d = dx * dx + dy * dy;
        if (!best || d < best.d) best = { key, rect, kind, reverse, d };
      });
      return best as { key: string; rect: DOMRect; kind: PestKind; reverse: boolean; d: number } | null;
    };

    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.defaultPrevented) return;
      if (e.target instanceof Element && e.target.closest(INTERACTIVE)) return;
      const pest = pestAt(e.clientX, e.clientY);
      if (!pest || coveredAt(e.clientX, e.clientY)) return;

      const x = pest.rect.left + pest.rect.width / 2;
      const y = pest.rect.top + pest.rect.height / 2;
      // The spray comes from below, from the side with more room
      const nx = x + (x > window.innerWidth / 2 ? -150 : 150);
      const ny = Math.min(window.innerHeight - 8, y + 130);
      const id = nextId++;
      setKills(k => [...k, {
        id, kind: pest.kind, x, y, w: pest.rect.width, h: pest.rect.height, reverse: pest.reverse,
        nx, ny, angle: (Math.atan2(y - ny, x - nx) * 180) / Math.PI, length: Math.hypot(x - nx, y - ny),
      }]);
      hiddenRef.current.add(pest.key);
      setHidden(h => ({ ...h, [pest.key]: true }));
      timers.push(
        window.setTimeout(() => setKills(k => k.filter(kill => kill.id !== id)), KILL_MS),
        window.setTimeout(() => {
          hiddenRef.current.delete(pest.key);
          setHidden(h => ({ ...h, [pest.key]: false }));
        }, RESPAWN_MS),
      );
    };

    // Crosshair cursor over a pest that can be hit
    let frame = 0;
    let last: { x: number; y: number } | null = null;
    const aim = () => {
      frame = 0;
      if (!last) return;
      const target = pestAt(last.x, last.y) && !coveredAt(last.x, last.y);
      document.documentElement.classList.toggle('pest-aim', !!target);
    };
    const onMove = (e: PointerEvent) => {
      last = { x: e.clientX, y: e.clientY };
      if (!frame) frame = requestAnimationFrame(aim);
    };

    document.addEventListener('click', onClick);
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      document.removeEventListener('click', onClick);
      window.removeEventListener('pointermove', onMove);
      cancelAnimationFrame(frame);
      timers.forEach(t => window.clearTimeout(t));
      document.documentElement.classList.remove('pest-aim');
    };
  }, []);

  return (
    <div className="backdrop-movers">
      {DRONES.map((d, i) => (
        <div
          key={`drone-${i}`}
          className={`mover-across${d.reverse ? ' mover-reverse' : ''}`}
          style={{ top: `${d.top}vh`, animationDuration: `${d.duration}s`, animationDelay: `${d.delay}s` }}
        >
          <div className="mover-drone" style={{ width: d.size, height: d.size }}>
            <div className="mover-mist" />
            <Drone />
          </div>
        </div>
      ))}

      {BUGS.map((b, i) => (
        <div
          key={`bug-${i}`}
          className={`mover-across${b.reverse ? ' mover-reverse' : ''}`}
          style={{ top: `${b.top}vh`, animationDuration: `${b.duration}s`, animationDelay: `${b.delay}s` }}
        >
          <div className={`mover-bug${hidden[`bug-${i}`] ? ' mover-hidden' : ''}`} ref={pestRef(`bug-${i}`, 'fly', b.reverse)}
            style={{ width: b.size, height: b.size * 0.75, animationDuration: `${b.wobble}s` }}>
            <Bug />
          </div>
        </div>
      ))}

      {WHITEFLIES.map((b, i) => (
        <div
          key={`whitefly-${i}`}
          className={`mover-across${b.reverse ? ' mover-reverse' : ''}`}
          style={{ top: `${b.top}vh`, animationDuration: `${b.duration}s`, animationDelay: `${b.delay}s` }}
        >
          <div className={`mover-bug mover-whitefly${hidden[`whitefly-${i}`] ? ' mover-hidden' : ''}`}
            ref={pestRef(`whitefly-${i}`, 'whitefly', b.reverse)}
            style={{ width: b.size, height: b.size * 0.83, animationDuration: `${b.wobble}s` }}>
            <Whitefly />
          </div>
        </div>
      ))}

      {HOPPERS.map((h, i) => (
        <div
          key={`hopper-${i}`}
          className={`mover-across${h.reverse ? ' mover-reverse' : ''}`}
          style={{ top: `${h.top}vh`, animationDuration: `${h.duration}s`, animationDelay: `${h.delay}s` }}
        >
          <div className={`mover-hopper${hidden[`hopper-${i}`] ? ' mover-hidden' : ''}`}
            ref={pestRef(`hopper-${i}`, 'hopper', h.reverse)}
            style={{ width: h.size, height: h.size * 0.6, animationDuration: `${h.hop}s` }}>
            <Grasshopper />
          </div>
        </div>
      ))}

      {/* Spray kills: a water jet from a nozzle below, a splash, and the pest flips and falls */}
      {kills.map(k => (
        <div key={k.id} className={`kill${SHOT === 'aim' ? ' kill-aim' : ''}`}>
          {SHOT === 'aim' ? <SniperAim kill={k} /> : <WaterJet kill={k} />}
          <div className="kill-at" style={{ left: k.x, top: k.y }}>
            {SHOT === 'water' && (
              <>
                <span className="impact-ripple" />
                <span className="impact-ripple impact-ripple-b" />
                <span className="impact-mist" />
                <span className="kill-splash" />
                {CROWN_DROPS.map((d, i) => (
                  <span key={i} className="crown" style={{ ['--dx' as string]: `${d.dx}px`, animationDelay: `${d.delay}s` }}>
                    <span className="crown-drop"
                      style={{ width: d.size, height: d.size * 1.25, ['--up' as string]: `${d.up}px`, ['--down' as string]: `${d.down}px`, animationDelay: `${d.delay}s` }} />
                  </span>
                ))}
              </>
            )}
            <div className="kill-body" style={{ width: k.w, height: k.h }}>
              <div style={{ width: '100%', height: '100%', scale: k.reverse ? '-1 1' : undefined }}>
                <PestPicture kind={k.kind} />
              </div>
            </div>
            <span className="kill-plus">{SHOT === 'aim' ? '+1 HIT' : '+1 SPRAYED'}</span>
          </div>
        </div>
      ))}

      {LEAVES.map((l, i) => (
        <div
          key={`leaf-${i}`}
          className="mover-fall"
          style={{ left: `${l.left}vw`, animationDuration: `${l.duration}s`, animationDelay: `${l.delay}s` }}
        >
          <div className="mover-leaf" style={{ width: l.size, height: l.size, animationDuration: `${l.sway}s` }}>
            <Leaf />
          </div>
        </div>
      ))}
    </div>
  );
}
