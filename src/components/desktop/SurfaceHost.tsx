import React from 'react';
import type { AppSurface, Application } from '../../types/appService';

export interface SurfaceHostProps {
  surface: AppSurface;
  application?: Application;
  onFocusNative?: (surface: AppSurface) => void;
  onRequestSnapshot?: (surface: AppSurface) => void;
  children?: React.ReactNode;
}

/**
 * Presentation-only surface adapter for app.v1.
 * Supports webview, embedded, stream, snapshot, native, external, and opaque modes
 * without leaking OS or policy logic into React.
 */
export const SurfaceHost: React.FC<SurfaceHostProps> = ({
  surface,
  application,
  onFocusNative,
  onRequestSnapshot,
  children,
}) => {
  if (children) {
    return <div className="w-full h-full overflow-hidden">{children}</div>;
  }

  switch (surface.mode) {
    case 'webview':
      return surface.webviewUrl ? (
        <iframe
          src={surface.webviewUrl}
          title={application?.displayName ?? surface.appId}
          className="w-full h-full border-0 bg-white/95"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
        />
      ) : (
        <div className="flex h-full items-center justify-center p-4 text-xs text-white/70">
          WebView surface waiting for URL ({surface.appId})
        </div>
      );

    case 'stream':
      return (
        <div className="flex h-full flex-col items-center justify-center gap-2 bg-black/60 p-4 text-center text-xs text-white/80">
          <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-mono text-[10px] text-emerald-300">
            STREAM · {surface.attached ? 'ATTACHED' : 'DETACHED'}
          </span>
          <p className="font-medium text-white">{application?.displayName ?? surface.appId}</p>
          {surface.streamUrl && (
            <code className="max-w-full truncate rounded bg-white/5 px-2 py-1 text-[10px] text-white/60">
              {surface.streamUrl}
            </code>
          )}
        </div>
      );

    case 'snapshot':
      return (
        <div className="relative flex h-full w-full flex-col items-center justify-center bg-black/50 p-3">
          {surface.snapshotDataUrl ? (
            <img
              src={surface.snapshotDataUrl}
              alt={application?.displayName ?? surface.appId}
              className="max-h-full max-w-full rounded object-contain"
            />
          ) : (
            <p className="text-xs text-white/70">No snapshot captured yet for {surface.appId}.</p>
          )}
          {onRequestSnapshot && (
            <button
              type="button"
              onClick={() => onRequestSnapshot(surface)}
              className="mt-2 rounded bg-white/10 px-2.5 py-1 text-[11px] text-white hover:bg-white/20"
            >
              Refresh Snapshot
            </button>
          )}
        </div>
      );

    case 'native':
    case 'external':
    case 'embedded':
      return (
        <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center text-xs text-white/80">
          <span className="rounded-full bg-sky-500/20 px-2.5 py-0.5 font-mono text-[10px] uppercase text-sky-300">
            {surface.mode} surface
          </span>
          <p className="font-medium text-white">{application?.displayName ?? surface.appId}</p>
          <p className="text-[11px] text-white/60">
            Window {surface.windowId} · Instance {surface.instanceId}
          </p>
          {onFocusNative && (
            <button
              type="button"
              onClick={() => onFocusNative(surface)}
              className="mt-1 rounded bg-white/10 px-3 py-1 text-[11px] font-medium text-white hover:bg-white/20"
            >
              Focus Native Window
            </button>
          )}
        </div>
      );

    case 'opaque':
    default:
      return (
        <div className="flex h-full flex-col items-center justify-center gap-1 p-4 text-center text-xs text-white/60">
          <p className="font-medium text-white/80">{application?.displayName ?? surface.appId}</p>
          <p>{surface.fallbackReason || 'Opaque surface (direct rendering unavailable on this platform)'}</p>
        </div>
      );
  }
};
