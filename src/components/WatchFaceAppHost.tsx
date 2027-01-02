import React, { useEffect, useState } from 'react';
import {
  AppWindow,
  ExternalLink,
  Maximize2,
  Minimize2,
  Monitor,
  RefreshCw,
  Sun,
  X,
} from 'lucide-react';
import type { HostedAppSession } from '../utils/localAppBridge';
import { BaseTransparentWidget } from './ui/BaseTransparentWidget';

export interface WatchFaceAppHostProps {
  sessions: HostedAppSession[];
  onMinimizeToWidget: (sessionId: string) => void;
  onExpandFromWidget: (sessionId: string) => void;
  onToggleMaximize: (sessionId: string) => void;
  onRefreshSession: (sessionId: string) => void;
  onRelaunchSession: (sessionId: string) => void;
  onWakeScreen: () => void;
  onCloseSession: (sessionId: string) => void;
}

export function WatchFaceAppHost({
  sessions,
  onMinimizeToWidget,
  onExpandFromWidget,
  onToggleMaximize,
  onRefreshSession,
  onRelaunchSession,
  onWakeScreen,
  onCloseSession,
}: WatchFaceAppHostProps) {
  const [refreshingId, setRefreshingId] = useState<string | null>(null);

  const activeWindow =
    sessions.find((s) => s.mode === 'maximized') ||
    sessions.find((s) => s.mode === 'expanded') ||
    null;
  const minimizedWidgets = sessions.filter((s) => s.mode === 'widget');

  // Periodically refresh surface snapshot for the active in-app window
  useEffect(() => {
    if (!activeWindow || activeWindow.status !== 'running') return;
    const timer = window.setInterval(() => {
      onRefreshSession(activeWindow.id);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [activeWindow?.id, activeWindow?.status, onRefreshSession]);

  if (sessions.length === 0) return null;

  return (
    <>
      {/* Minimized App Widgets pinned on the main Watch Face */}
      {minimizedWidgets.length > 0 && (
        <div
          data-master-ui="true"
          data-testid="watch-face-app-widgets"
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute left-5 top-[74px] z-[28] flex flex-wrap items-start gap-2.5 max-w-[min(70vw,720px)]"
        >
          {minimizedWidgets.map((session) => (
            <BaseTransparentWidget
              key={session.id}
              data-testid={`watch-face-app-widget-${session.app.id}`}
              className="group relative flex w-[212px] flex-col overflow-hidden rounded-xl border border-white/15 bg-[#070d19]/75 text-white shadow-xl backdrop-blur-xl transition-all hover:border-white/30"
            >
              <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-white/10">
                <button
                  type="button"
                  onClick={() => onExpandFromWidget(session.id)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                  title={`Expand ${session.app.name} inside ATAVERSE`}
                >
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      session.status === 'running'
                        ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]'
                        : session.status === 'launching'
                          ? 'bg-sky-400 animate-pulse'
                          : 'bg-amber-400'
                    }`}
                  />
                  <span className="truncate text-xs font-medium text-white/95">
                    {session.app.name}
                  </span>
                </button>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    aria-label={`Expand ${session.app.name}`}
                    title="Expand inside ATAVERSE"
                    onClick={() => onExpandFromWidget(session.id)}
                    className="rounded p-1 text-white/60 hover:bg-white/10 hover:text-white cursor-pointer"
                  >
                    <Maximize2 className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Close ${session.app.name} widget`}
                    title="Close widget"
                    onClick={() => onCloseSession(session.id)}
                    className="rounded p-1 text-white/50 hover:bg-white/10 hover:text-white cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onExpandFromWidget(session.id)}
                className="flex flex-col gap-1.5 px-3 py-2 text-left cursor-pointer hover:bg-white/[0.04]"
              >
                {session.snapshotDataUrl ? (
                  <img
                    src={session.snapshotDataUrl}
                    alt={`${session.app.name} live preview`}
                    className="h-20 w-full rounded-md border border-white/10 object-cover"
                  />
                ) : (
                  <div className="flex items-center justify-between text-[11px] text-white/65">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <AppWindow className="h-3.5 w-3.5 text-sky-300/80 shrink-0" />
                      <span className="truncate">
                        {session.status === 'launching'
                          ? 'Starting app...'
                          : session.status === 'error'
                            ? 'Launch failed'
                            : 'Running on device'}
                      </span>
                    </span>
                    {session.pid ? (
                      <span className="font-mono text-[10px] text-white/45">PID {session.pid}</span>
                    ) : null}
                  </div>
                )}
                <span className="text-[10px] uppercase tracking-wider text-sky-300/80">
                  Click to open in ATAVERSE
                </span>
              </button>
            </BaseTransparentWidget>
          ))}
        </div>
      )}

      {/* Embedded In-App Surface Stage inside ATAVERSE Remote */}
      {activeWindow && (
        <div
          data-master-ui="true"
          data-allow-scroll="true"
          data-testid="watch-face-embedded-app-stage"
          onPointerDown={(e) => e.stopPropagation()}
          className={
            activeWindow.mode === 'maximized'
              ? 'fixed inset-x-4 bottom-4 top-[72px] z-[42] flex flex-col overflow-hidden rounded-2xl border border-white/20 bg-[#050a16]/94 text-white shadow-2xl backdrop-blur-2xl'
              : 'fixed left-1/2 top-1/2 z-[42] flex h-[min(74vh,640px)] w-[min(90vw,960px)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-white/20 bg-[#050a16]/94 text-white shadow-2xl backdrop-blur-2xl'
          }
        >
          {/* App Window Title Bar */}
          <div className="flex items-center justify-between gap-3 border-b border-white/12 bg-white/[0.04] px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                  activeWindow.status === 'running'
                    ? 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.85)]'
                    : activeWindow.status === 'launching'
                      ? 'bg-sky-400 animate-pulse'
                      : 'bg-amber-400'
                }`}
              />
              <AppWindow className="h-4 w-4 shrink-0 text-sky-300" />
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-white">
                  {activeWindow.app.name}
                </div>
                <div className="flex items-center gap-2 text-[11px] text-white/55">
                  <span>{activeWindow.platform || activeWindow.app.platform || 'Local Device'}</span>
                  {activeWindow.pid ? <span className="font-mono">PID {activeWindow.pid}</span> : null}
                  {activeWindow.windowTitle && activeWindow.windowTitle !== activeWindow.app.name ? (
                    <span className="truncate">· {activeWindow.windowTitle}</span>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                title="Wake display / unlock screen"
                onClick={() => onWakeScreen()}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.05] px-2 py-1 text-[11px] text-white/75 hover:bg-white/12 hover:text-white cursor-pointer"
              >
                <Sun className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Wake</span>
              </button>
              <button
                type="button"
                title="Refresh live app surface"
                onClick={() => {
                  setRefreshingId(activeWindow.id);
                  onRefreshSession(activeWindow.id);
                  window.setTimeout(() => setRefreshingId(null), 700);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.05] px-2 py-1 text-[11px] text-white/75 hover:bg-white/12 hover:text-white cursor-pointer"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshingId === activeWindow.id ? 'animate-spin' : ''}`}
                />
                <span className="hidden sm:inline">Refresh</span>
              </button>
              <button
                type="button"
                data-testid="minimize-app-to-widget"
                title="Minimize app UI to a Watch Face widget"
                onClick={() => onMinimizeToWidget(activeWindow.id)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/20 px-2.5 py-1 text-[11px] font-medium text-sky-200 hover:bg-sky-500/30 hover:text-white cursor-pointer"
              >
                <Minimize2 className="h-3.5 w-3.5" />
                <span>Minimize to Widget</span>
              </button>
              <button
                type="button"
                aria-label={activeWindow.mode === 'maximized' ? 'Restore window size' : 'Maximize window'}
                title={activeWindow.mode === 'maximized' ? 'Restore size' : 'Maximize'}
                onClick={() => onToggleMaximize(activeWindow.id)}
                className="rounded-lg border border-white/10 bg-white/[0.05] p-1.5 text-white/70 hover:bg-white/12 hover:text-white cursor-pointer"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Close app container"
                title="Close"
                onClick={() => onCloseSession(activeWindow.id)}
                className="rounded-lg border border-white/10 bg-white/[0.05] p-1.5 text-white/70 hover:bg-rose-500/30 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Embedded App Surface Viewport */}
          <div className="relative flex flex-1 flex-col items-center justify-center overflow-hidden bg-[#02050c] p-4">
            {activeWindow.status === 'launching' ? (
              <div className="flex flex-col items-center gap-3 text-center">
                <RefreshCw className="h-7 w-7 animate-spin text-sky-400" />
                <div className="text-sm font-medium text-white">
                  Launching {activeWindow.app.name} inside ATAVERSE...
                </div>
                <p className="max-w-md text-xs text-white/55">
                  Connecting to the local ATAVERSE Remote app bridge and attaching the surface.
                </p>
              </div>
            ) : activeWindow.status === 'error' ? (
              <div className="flex max-w-md flex-col items-center gap-3 text-center">
                <Monitor className="h-8 w-8 text-amber-400" />
                <div className="text-sm font-medium text-amber-200">
                  Could not launch {activeWindow.app.name}
                </div>
                <p className="text-xs text-white/65">{activeWindow.error || 'Local bridge error'}</p>
                <button
                  type="button"
                  onClick={() => onRelaunchSession(activeWindow.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry Launch
                </button>
              </div>
            ) : activeWindow.snapshotDataUrl ? (
              <img
                src={activeWindow.snapshotDataUrl}
                alt={`${activeWindow.app.name} live surface`}
                className="h-full w-full rounded-xl border border-white/10 object-contain bg-black"
              />
            ) : (
              <div className="flex max-w-lg flex-col items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-400/30 bg-emerald-500/15 text-emerald-300">
                  <AppWindow className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-white">{activeWindow.app.name} is Running</h3>
                  <p className="mt-1 text-xs leading-relaxed text-white/65">
                    Launched through the local ATAVERSE Remote runtime
                    {activeWindow.pid ? ` (PID ${activeWindow.pid})` : ''}. Use{' '}
                    <span className="text-sky-300 font-medium">Minimize to Widget</span> to pin this app
                    onto your main Watch Face, or click <span className="text-white/90">Focus App</span>{' '}
                    to bring its native window to the foreground.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => onRelaunchSession(activeWindow.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20 cursor-pointer"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Focus App
                  </button>
                  <button
                    type="button"
                    onClick={() => onMinimizeToWidget(activeWindow.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/20 px-3 py-1.5 text-xs font-medium text-sky-100 hover:bg-sky-500/30 cursor-pointer"
                  >
                    <Minimize2 className="h-3.5 w-3.5" />
                    Minimize to Watch Face Widget
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
