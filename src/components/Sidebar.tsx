import { useEffect, useState } from 'react';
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

/** Emblem: a leaf inside a hexagon, with a spinning sensor orbit and a soft pulse. */
function BrandMark() {
  return (
    <svg className="brand-mark shrink-0" width="44" height="44" viewBox="0 0 48 48" fill="none" aria-hidden="true">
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
      <path d="M16 31c0-9 6.5-15 17-16-.5 10.5-6.8 17-15.5 17.2L16 31Z" fill="url(#brand-leaf)" />
      <path d="M17.5 31.5C21 27 25 23 30 18.5" stroke="#052e16" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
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
