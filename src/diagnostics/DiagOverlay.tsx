import { type ConnectionState } from '../realtime/transport';

export interface DiagMetrics {
  fps: number;
  playerCount: number;
  capacity: number;
  pingMs: number | null;
  sendHz: number;
  bakeCacheEntries: number;
  bakeCacheMax: number;
  totalBakes: number;
  connectionState: ConnectionState;
}

/**
 * Hidden diagnostics stress-test overlay shown strictly when ?diag=1 is present.
 */
export function DiagOverlay({ metrics }: { metrics: DiagMetrics }) {
  return (
    <aside
      aria-label="Room diagnostics"
      className="pointer-events-none fixed top-16 left-3 z-40 px-3 py-2.5 rounded-xl bg-[var(--marino-profundo)]/92 text-[var(--papel)] border border-[var(--lavanda)]/35 text-xs flex flex-col gap-1 shadow-md"
      style={{ fontFamily: 'var(--font-mono)' }}
    >
      <div className="font-bold text-[var(--mostaza)]">Diagnostics (?diag=1)</div>
      <div className="tabular-nums">FPS: {metrics.fps}</div>
      <div className="tabular-nums">
        Players: {metrics.playerCount}/{metrics.capacity}
      </div>
      <div className="tabular-nums">
        RTT: {metrics.pingMs !== null ? `${Math.round(metrics.pingMs)} ms` : '—'}
      </div>
      <div className="tabular-nums">Send rate: {metrics.sendHz} Hz</div>
      <div className="tabular-nums">
        Bake LRU: {metrics.bakeCacheEntries}/{metrics.bakeCacheMax} ({metrics.totalBakes} bakes)
      </div>
      <div>Socket: {metrics.connectionState}</div>
    </aside>
  );
}
