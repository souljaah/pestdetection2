import { useEffect, useMemo, useState } from 'react';
import type { DetectionRecord } from '../lib/cameras';
import { useRecordings, type RecordingRecord } from '../lib/recordings';
import { deleteAllSnapshots, deleteSnapshot, isRecord } from '../lib/api';
import { useApiResource } from '../lib/useApiResource';

/** GET /api/detections also sends these; DetectionRecord does not declare them. */
type SlideDetection = DetectionRecord & {
  detectedAt?: string;
  box?: { x: number; y: number; w: number; h: number };
  hasSnapshot?: boolean; // a picture of this detection is saved (api/snapshots.py)
};

/** GET /api/snapshots: how many detection pictures are saved and how much disk space they use. */
type SnapshotUsage = { count: number; bytes: number };
const NO_USAGE: SnapshotUsage = { count: 0, bytes: 0 };
const isUsage = (v: unknown): v is SnapshotUsage =>
  isRecord(v) && typeof v.count === 'number' && typeof v.bytes === 'number';

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const AUTOPLAY_MS = 4000;
// A detection is matched to a recording of its zone that was running at that moment (seconds of slack).
const MATCH_SLACK_SECONDS = 2;

/** The recording of the detection's zone that covers its time, and how far into it the detection is. */
function findFrame(d: SlideDetection, recordings: RecordingRecord[]): { id: number; t: number } | null {
  if (!d.detectedAt || d.zoneId === undefined) return null;
  const at = Date.parse(d.detectedAt);
  if (Number.isNaN(at)) return null;
  for (const r of recordings) {
    if (r.zoneId !== d.zoneId || r.kind !== 'mjpeg') continue;
    const start = Date.parse(r.startedAt);
    if (Number.isNaN(start)) continue;
    const t = (at - start) / 1000;
    if (t >= -MATCH_SLACK_SECONDS && t <= r.durationSeconds + MATCH_SLACK_SECONDS) {
      return { id: r.id, t: Math.min(Math.max(t, 0), r.durationSeconds) };
    }
  }
  return null;
}

/**
 * Slideshow of the pest detections shown in the Event Timeline (History page): one detection per
 * slide with the recorded camera frame and its box, when the feed was recorded at that moment.
 */
export default function DetectionSlides({
  detections,
  showId,
  showRequest = 0,
}: {
  detections: DetectionRecord[];
  showId?: string | number; // jump to this detection (tapped in the Event Timeline)...
  showRequest?: number; // ...each time this number changes, even when it is the same detection again
}) {
  const { data: recordings } = useRecordings();
  const slides = useMemo(
    () =>
      [...(detections as SlideDetection[])].sort(
        (a, b) => Date.parse(b.detectedAt ?? '') - Date.parse(a.detectedAt ?? '') || 0,
      ),
    [detections],
  );
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  // Saved pictures: deleted ones are hidden at once (the detection list refreshes a bit later)
  const usage = useApiResource('/api/snapshots', NO_USAGE, isUsage, 15000);
  const [removed, setRemoved] = useState<Record<string, boolean>>({});
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const removePicture = async (id: string | number) => {
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteSnapshot(id);
      setRemoved(r => ({ ...r, [String(id)]: true }));
      await usage.refetch();
    } catch {
      setDeleteError('Could not delete the picture.');
    } finally {
      setDeleting(false);
    }
  };

  const removeAllPictures = async () => {
    if (!window.confirm(`Delete all ${usage.data.count} saved detection pictures? The detections themselves are kept.`)) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteAllSnapshots();
      setRemoved(r => ({ ...r, ...Object.fromEntries(slides.map(d => [String(d.id), true])) }));
      await usage.refetch();
    } catch {
      setDeleteError('Could not delete the pictures.');
    } finally {
      setDeleting(false);
    }
  };

  const count = slides.length;
  const current = count ? slides[Math.min(index, count - 1)] : null;
  const go = (step: number) => setIndex(i => (count ? (Math.min(i, count - 1) + step + count) % count : 0));

  useEffect(() => {
    if (index >= count && count) setIndex(count - 1);
  }, [count, index]);

  useEffect(() => {
    if (showId === undefined || !showRequest) return;
    const i = slides.findIndex(s => String(s.id) === String(showId));
    if (i >= 0) {
      setIndex(i);
      setPlaying(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showId, showRequest]);

  useEffect(() => {
    if (!playing || count < 2) return;
    const timer = setInterval(() => setIndex(i => (i + 1) % count), AUTOPLAY_MS);
    return () => clearInterval(timer);
  }, [playing, count]);

  if (!current) return null;

  const recorded = findFrame(current, recordings);
  // The saved picture comes first; without one, the frame from the recording (when it still exists)
  const snapshotKey = `snap-${current.id}`;
  const hasPicture = !!current.hasSnapshot && !removed[String(current.id)] && !failed[snapshotKey];
  const frame = hasPicture
    ? { src: `/api/detections/${encodeURIComponent(String(current.id))}/snapshot`, key: snapshotKey }
    : recorded && { src: `/api/recordings/${recorded.id}/frame?t=${recorded.t.toFixed(1)}`, key: `${current.id}` };
  const frameKey = frame ? frame.key : `${current.id}`;
  const showFrame = frame && !failed[frameKey];
  const position = Math.min(index, count - 1);

  const buttonStyle = {
    background: '#0d2115',
    border: '1px solid #1a3022',
    color: '#86efac',
  };

  return (
    <div
      className="p-5 outline-none"
      style={{ borderBottom: '1px solid #1a3022' }}
      tabIndex={0}
      onKeyDown={e => {
        if (e.key === 'ArrowLeft') go(-1);
        if (e.key === 'ArrowRight') go(1);
      }}
    >
      <div className="flex items-center justify-between mb-3 gap-3 flex-wrap">
        <span className="font-display text-xs tracking-widest uppercase" style={{ color: '#ef4444' }}>
          Pest Detected — Slides
        </span>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => go(-1)} disabled={count < 2}
            className="px-3 py-1.5 rounded-lg font-mono text-xs disabled:opacity-40" style={buttonStyle}
            aria-label="Previous detection">
            ◀ Prev
          </button>
          <span className="font-mono text-xs w-16 text-center" style={{ color: '#6b9478' }}>
            {position + 1} / {count}
          </span>
          <button type="button" onClick={() => go(1)} disabled={count < 2}
            className="px-3 py-1.5 rounded-lg font-mono text-xs disabled:opacity-40" style={buttonStyle}
            aria-label="Next detection">
            Next ▶
          </button>
          <button type="button" onClick={() => setPlaying(p => !p)} disabled={count < 2}
            className="px-3 py-1.5 rounded-lg font-mono text-xs disabled:opacity-40" style={buttonStyle}
            aria-label={playing ? 'Pause slideshow' : 'Play slideshow'}>
            {playing ? '❚❚ Pause' : '▶ Play'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-4 items-center">
        {/* Picture: the recorded frame at the moment of the detection, with the pest's box */}
        <div className="rounded-lg overflow-hidden flex items-center justify-center"
          style={{ background: '#050d08', border: '1px solid #1a3022', minHeight: 220 }}>
          {showFrame ? (
            <div className="relative inline-block">
              <img
                key={frameKey}
                src={frame.src}
                alt={`${current.pestClass} detected in ${current.zoneName}`}
                className="block max-w-full"
                style={{ maxHeight: 320 }}
                onError={() => setFailed(f => ({ ...f, [frameKey]: true }))}
              />
              {current.box && (
                <div className="absolute border-2 border-red-500 rounded pointer-events-none"
                  style={{
                    left: `${current.box.x * 100}%`,
                    top: `${current.box.y * 100}%`,
                    width: `${current.box.w * 100}%`,
                    height: `${current.box.h * 100}%`,
                    boxShadow: '0 0 0 1px #00000060',
                  }} />
              )}
              {hasPicture && (
                <button type="button" onClick={() => void removePicture(current.id)} disabled={deleting}
                  className="absolute top-2 right-2 px-2 py-1 rounded font-mono text-xs text-white disabled:opacity-50"
                  style={{ background: '#000000b0', border: '1px solid #ef444480' }}
                  title="Delete this saved picture (the detection is kept)">
                  🗑 Delete picture
                </button>
              )}
            </div>
          ) : (
            <div className="text-center px-6">
              <div className="text-4xl mb-2">🐛</div>
              <div className="font-mono text-xs" style={{ color: '#4a7a58' }}>
                No recorded frame for this detection.
              </div>
            </div>
          )}
        </div>

        {/* Details */}
        <div className="space-y-3">
          <div>
            <div className="font-display text-2xl font-800 text-green-50 uppercase tracking-wide">{current.pestClass}</div>
            <div className="font-mono text-sm" style={{ color: '#ef4444' }}>
              {current.confidence.toFixed(1)}% confidence
            </div>
          </div>
          {[
            ['Zone', current.zoneName],
            ['Camera', current.camera],
            ['Date', current.date],
            ['Time', current.time],
            ['Status', current.status.replace('_', ' ')],
          ].map(([label, value]) => (
            <div key={label} className="flex gap-3">
              <span className="font-mono text-xs uppercase tracking-wider w-16" style={{ color: '#4a7a58' }}>{label}</span>
              <span className="font-mono text-xs text-green-200">{value}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Dots (up to 20 detections) */}
      {count > 1 && count <= 20 && (
        <div className="flex justify-center gap-1.5 mt-4">
          {slides.map((s, i) => (
            <button key={s.id} type="button" onClick={() => setIndex(i)} aria-label={`Show detection ${i + 1}`}
              className="w-2 h-2 rounded-full"
              style={{ background: i === position ? '#ef4444' : '#1a3022' }} />
          ))}
        </div>
      )}

      {/* Storage used by the saved detection pictures, and deleting them all */}
      {usage.data.count > 0 && (
        <div className="flex flex-wrap items-center justify-end gap-3 mt-4">
          {deleteError && <span className="font-mono text-xs" style={{ color: '#ef4444' }}>{deleteError}</span>}
          <span className="font-mono text-xs" style={{ color: '#4a7a58' }}>
            Saved pictures: {usage.data.count} ({formatSize(usage.data.bytes)})
          </span>
          <button type="button" onClick={() => void removeAllPictures()} disabled={deleting}
            className="px-3 py-1.5 rounded-lg font-mono text-xs disabled:opacity-40"
            style={{ background: '#ef444415', border: '1px solid #ef444460', color: '#f87171' }}>
            🗑 Delete all pictures
          </button>
        </div>
      )}
    </div>
  );
}
