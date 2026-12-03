import { useEffect, useRef, useState } from 'react';
import type { Page } from '../types';

const NAV_ITEMS: { id: Page; label: string; icon: string }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: '⬛' },
  { id: 'live-monitoring', label: 'Live Monitoring', icon: '📹' },
  { id: 'recordings', label: 'Recordings', icon: '⏺️' },
  { id: 'detection-logs', label: 'Detection Logs', icon: '📋' },
  { id: 'spray-logs', label: 'Spray Logs', icon: '💧' },
  { id: 'history', label: 'History', icon: '📊' },
  { id: 'camera-status', label: 'Camera Status', icon: '🎥' },
  { id: 'system-settings', label: 'System Settings', icon: '⚙️' },
];

// Spray droplets that burst out when the logo's aphid is squashed (dx, dy in SVG units)
const SPRAY_DROPS = [
  [0, -15], [10.5, -10.5], [15, 0], [10.5, 10.5], [0, 15], [-10.5, 10.5], [-15, 0], [-10.5, -10.5],
  [5.5, -13.5], [13.5, 5.5], [-5.5, 13.5], [-13.5, -5.5],
];

type SquashPhase = 'idle' | 'aim' | 'dead' | 'gone';

/**
 * Emblem: an aphid inside a hexagon, with a spinning sensor orbit and a soft pulse.
 * Tap it to squash the aphid: a spray burst, it flips belly-up with X eyes and a splat, "+1"
 * pops up, then a new one crawls back. Done with CSS transitions (index.css), which still play
 * when the system asks for reduced motion.
 */
function BrandMark() {
  const [phase, setPhase] = useState<SquashPhase>('idle');
  const [squashed, setSquashed] = useState(0);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(t => window.clearTimeout(t)), []);

  const squash = () => {
    if (phase !== 'idle') return;
    setSquashed(n => n + 1);
    setPhase('aim');
    // a moment later, so the burst starts from the middle every time
    timers.current = [
      window.setTimeout(() => setPhase('dead'), 40),
      window.setTimeout(() => setPhase('gone'), 1700),
      window.setTimeout(() => setPhase('idle'), 2600),
    ];
  };

  return (
    <button
      type="button"
      onClick={squash}
      className="brand-squash relative shrink-0 p-0 bg-transparent border-0 cursor-pointer rounded-full"
      title={squashed ? `Pests squashed: ${squashed}` : 'Tap to squash the pest'}
      aria-label="Squash the pest"
    >
    <svg className={`brand-mark brand-${phase} shrink-0 block`} width="44" height="44" viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="brand-leaf" x1="14" y1="34" x2="34" y2="12" gradientUnits="userSpaceOnUse">
          <stop stopColor="#16a34a" />
          <stop offset="0.6" stopColor="#4ade80" />
          <stop offset="1" stopColor="#d9f99d" />
        </linearGradient>
        <radialGradient id="brand-core" cx="24" cy="24" r="20" gradientUnits="userSpaceOnUse">
          <stop stopColor="#22c55e" stopOpacity="0.35" />
          <stop offset="1" stopColor="#22c55e" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="24" cy="24" r="20" fill="url(#brand-core)" />
      <circle className="brand-pulse" cx="24" cy="24" r="16" stroke="#4ade80" strokeWidth="1" />
      <path d="M24 6.5 39.2 15.25v17.5L24 41.5 8.8 32.75v-17.5L24 6.5Z" fill="#06150b" stroke="#22c55e" strokeOpacity="0.7" strokeWidth="1.2" />
      <g className="brand-orbit">
        <circle cx="24" cy="24" r="22" stroke="#4ade80" strokeOpacity="0.35" strokeWidth="1" strokeDasharray="3 6" />
        <circle cx="24" cy="2" r="1.8" fill="#a3e635" />
      </g>
      {/* Splat left behind when the aphid is squashed */}
      <path className="brand-splat" d="M24 15.5c2 .2 2.4 2.4 4.1 2.2 1.9-.3 2.6 1.6 1.9 3.1-.6 1.3 1.6 2.3 1.5 3.9-.1 1.7-2.3 1.8-2.2 3.5.2 1.9-1.4 3.4-3.1 2.6-1.4-.6-2.2 1.6-3.9 1.3-1.6-.3-1.3-2.4-2.9-2.9-1.8-.5-2.6-2.3-1.4-3.6 1-1.1-.9-2.6-.2-4.1.8-1.6 2.9-.9 3.6-2.5.6-1.5 1.1-3.6 2.6-3.5Z" fill="#14532d" stroke="#22c55e" strokeOpacity="0.4" strokeWidth="0.5" />
      {/* An aphid (one of the detected pests), seen from above, inside a target lock */}
      <g className="brand-pest">
        <path className="brand-lock" d="M10.5 15.5v-4h4M33.5 11.5h4v4M37.5 32.5v4h-4M14.5 36.5h-4v-4" stroke="#a3e635" strokeOpacity="0.5" strokeWidth="0.9" strokeLinecap="round" strokeLinejoin="round" />
        <g className="brand-legs" stroke="#86efac" strokeWidth="0.9" strokeLinecap="round" strokeLinejoin="round">
          <path className="brand-antenna brand-antenna-l" d="M22.8 13.7C20.9 10 17.2 7.9 13.3 8.7c-1.2.3-2 1-2.4 2" />
          <path className="brand-antenna brand-antenna-r" d="M25.3 13.6C27.5 10.2 31.1 8.6 34.8 9.9" />
          <path d="M19.3 20.3 15.6 19.4 13.2 16.4M18.1 24.4 13.9 24.1 11.8 21.4M18.7 28.7 15.3 30.6 14.6 34.1" />
          <path d="M28.7 20.1 32.1 18.2 33.3 14.9M29.9 24.6 34 25.6 36.1 27.9M29.3 28.9 32.3 32 31.7 35.4" />
        </g>
        <path className="brand-tube" d="M20.8 30.5 19.2 34.6M27.2 30.6 28.6 34.5" stroke="#4ade80" strokeWidth="1.45" strokeLinecap="round" />
        <path className="brand-body" d="M24.1 16.6c4.3-.1 6.8 4.2 6.8 8.8 0 4.9-3.1 8.1-6.9 8.1-3.8 0-6.9-3-6.8-7.9.1-4.6 2.6-8.9 6.9-9Z" fill="#4ade80" />
        <path d="M24 18.2v12.6" stroke="#15803d" strokeOpacity="0.55" strokeWidth="0.7" strokeLinecap="round" />
        <path d="M19.4 22.9c3 1.1 6.2 1.1 9.1-.1M18.4 26.6c3.6 1.4 7.4 1.4 11.1 0M19.5 30.1c2.9 1.1 5.9 1.1 8.8 0" stroke="#052e16" strokeOpacity="0.45" strokeWidth="0.7" strokeLinecap="round" />
        <ellipse className="brand-shine" cx="21.4" cy="21.4" rx="1.3" ry="2.4" transform="rotate(-24 21.4 21.4)" fill="#d9f99d" fillOpacity="0.5" />
        <path className="brand-tube" d="M24 33.4v1.5" stroke="#4ade80" strokeWidth="1.1" strokeLinecap="round" />
        <ellipse className="brand-body brand-head" cx="24" cy="15.2" rx="2.7" ry="2.3" fill="#22c55e" />
        <g className="brand-eyes">
          <circle cx="21.6" cy="14.6" r="0.6" fill="#b91c1c" />
          <circle cx="26.4" cy="14.6" r="0.6" fill="#b91c1c" />
        </g>
        <path className="brand-xeyes" d="M21 14l1.2 1.2M22.2 14 21 15.2M25.8 14l1.2 1.2M27 14l-1.2 1.2" stroke="#fef2f2" strokeWidth="0.6" strokeLinecap="round" />
      </g>
      {/* Spray burst */}
      <circle className="brand-zap" cx="24" cy="24" r="7" stroke="#d9f99d" strokeWidth="1.2" />
      {SPRAY_DROPS.map(([dx, dy], i) => (
        <circle key={i} className="brand-drop" cx="24" cy="24" r={i % 3 === 0 ? 1.1 : 0.8} fill="#bbf7d0"
          style={{ ['--dx' as string]: `${dx}px`, ['--dy' as string]: `${dy}px` }} />
      ))}
    </svg>
      <span className="brand-plus" aria-hidden="true">+1 SQUASHED</span>
    </button>
  );
}

interface SidebarProps {
  currentPage: Page;
  onNavigate: (page: Page) => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

export default function Sidebar({ currentPage, onNavigate, mobileOpen, onMobileClose }: SidebarProps) {
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const formatted = time.toLocaleTimeString('en-US', { hour12: true, hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const dateStr = time.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

  const handleNav = (page: Page) => {
    onNavigate(page);
    onMobileClose();
  };

  return (
    <>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={onMobileClose}
        />
      )}

      <aside
        className={[
          'glass-sidebar fixed top-0 left-0 h-full z-40 flex flex-col',
          'w-64 transition-transform duration-300',
          'lg:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        ].join(' ')}
        style={{ background: '#050e07', borderRight: '1px solid #1a3022' }}
      >
        {/* Logo */}
        <div className="relative px-5 pt-5 pb-4">
          <div className="flex items-center gap-3">
            <BrandMark />
            <div className="min-w-0">
              <div className="font-display text-green-400 text-xs tracking-[0.3em] font-700 uppercase">Smart Crop</div>
              <div className="brand-title font-display text-base leading-tight tracking-wider font-800 uppercase">
                Monitoring System
              </div>
            </div>
          </div>
          <div className="absolute left-0 right-0 bottom-0" style={{ background: '#1a3022', height: 1 }}>
            <div className="chrome-sheen" />
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 py-4 overflow-y-auto">
          <div className="px-4 mb-2">
            <span className="font-mono text-xs tracking-widest uppercase" style={{ color: '#3d6650' }}>Navigation</span>
          </div>
          {NAV_ITEMS.map(item => {
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-all duration-150 group ${active ? 'nav-active' : ''}`}
                style={{
                  background: active ? 'linear-gradient(90deg, #22c55e20, transparent)' : 'transparent',
                  borderLeft: active ? '2px solid #22c55e' : '2px solid transparent',
                  color: active ? '#22c55e' : '#86a98c',
                }}
              >
                <span className="text-base">{item.icon}</span>
                <span
                  className="font-display text-sm font-600 tracking-wide uppercase transition-colors"
                  style={{ color: active ? '#22c55e' : undefined }}
                >
                  {item.label}
                </span>
                {item.id === 'live-monitoring' && (
                  <span className="ml-auto">
                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-green-400 dot-online" />
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="p-4" style={{ borderTop: '1px solid #1a3022' }}>
          <div className="flex items-center gap-2 mb-3">
            <span className="inline-block w-2 h-2 rounded-full bg-green-400 dot-online" />
            <span className="font-mono text-xs text-green-400 font-600">SYSTEM ONLINE</span>
          </div>
          <div className="font-mono text-xs mb-1" style={{ color: '#4a7a58' }}>{dateStr}</div>
          <div className="font-mono text-sm font-600 text-green-300 mb-3">{formatted}</div>
          <div
            className="flex items-center gap-2 px-3 py-2 rounded-md"
            style={{ background: '#0a1a10', border: '1px solid #1a3022' }}
          >
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-700 font-display"
              style={{ background: '#166534', color: '#4ade80' }}
            >
              Admin
            </div>
            <div>
              <div className="text-xs font-600 text-green-100">Admin</div>
              <div className="font-mono text-xs" style={{ color: '#4a7a58' }}>Alejandro L</div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
