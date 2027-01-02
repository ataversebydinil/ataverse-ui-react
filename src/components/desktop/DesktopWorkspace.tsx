import React, { useMemo, useState } from 'react';
import { BaseTransparentWidget } from '../ui/BaseTransparentWidget';
import { AppWindowFrame } from './AppWindowFrame';
import {
  resolvePreferredSurfaceMode,
  type AppSurface,
  type AppWindow,
  type Application,
  type DesktopWorkspaceMode,
  type DeviceWorkspace,
} from '../../types/appService';

export interface DesktopWorkspaceProps {
  deviceId: string;
  apps: Application[];
  windows: AppWindow[];
  surfaces: AppSurface[];
  workspaces: DeviceWorkspace[];
  initialMode?: DesktopWorkspaceMode;
  onLaunchApp?: (app: Application) => void;
  onFocusWindow?: (windowId: string) => void;
  onMinimizeWindow?: (windowId: string) => void;
  onToggleMaximizeWindow?: (windowId: string) => void;
  onCloseWindow?: (windowId: string) => void;
  onActivateWorkspace?: (workspaceId: string) => void;
  onWakeScreen?: () => void;
}

/**
 * Presentation-only DesktopWorkspace for app.v1.
 * Supports launcher_mode (dynamic installed app inventory from AppService)
 * and workspace_mode (floating transparent AppWindowFrames + DeviceWorkspace switching).
 */
export const DesktopWorkspace: React.FC<DesktopWorkspaceProps> = ({
  deviceId,
  apps,
  windows,
  surfaces,
  workspaces,
  initialMode = 'workspace_mode',
  onLaunchApp,
  onFocusWindow,
  onMinimizeWindow,
  onToggleMaximizeWindow,
  onCloseWindow,
  onActivateWorkspace,
  onWakeScreen,
}) => {
  const [mode, setMode] = useState<DesktopWorkspaceMode>(initialMode);
  const [query, setQuery] = useState('');

  const filteredApps = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return apps;
    return apps.filter(
      (app) =>
        app.displayName.toLowerCase().includes(q) ||
        app.appId.toLowerCase().includes(q) ||
        app.kind.toLowerCase().includes(q),
    );
  }, [apps, query]);

  const surfaceByWindow = useMemo(() => {
    const map = new Map<string, AppSurface>();
    for (const s of surfaces) {
      map.set(s.windowId, s);
    }
    return map;
  }, [surfaces]);

  const appById = useMemo(() => {
    const map = new Map<string, Application>();
    for (const a of apps) {
      map.set(a.appId, a);
    }
    return map;
  }, [apps]);

  return (
    <div
      data-desktop-workspace-device={deviceId}
      data-desktop-workspace-mode={mode}
      className="relative flex h-full w-full flex-col overflow-hidden text-white"
    >
      <BaseTransparentWidget
        as="header"
        variant="overlay"
        className="z-30 flex items-center justify-between gap-3 px-4 py-2 text-xs"
      >
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] uppercase tracking-wider text-sky-300">
            app.v1 · {deviceId}
          </span>
          <div className="flex rounded bg-white/10 p-0.5">
            <button
              type="button"
              onClick={() => setMode('workspace_mode')}
              className={`rounded px-2 py-0.5 text-[11px] ${
                mode === 'workspace_mode' ? 'bg-white/20 text-white' : 'text-white/65'
              }`}
            >
              Workspace ({windows.length})
            </button>
            <button
              type="button"
              onClick={() => setMode('launcher_mode')}
              className={`rounded px-2 py-0.5 text-[11px] ${
                mode === 'launcher_mode' ? 'bg-white/20 text-white' : 'text-white/65'
              }`}
            >
              Launcher ({apps.length})
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {workspaces.map((ws) => (
            <button
              key={ws.workspaceId}
              type="button"
              onClick={() => onActivateWorkspace?.(ws.workspaceId)}
              className={`rounded px-2 py-0.5 text-[11px] ${
                ws.active ? 'bg-emerald-500/30 text-emerald-200' : 'bg-white/10 text-white/70 hover:bg-white/20'
              }`}
            >
              {ws.name}
            </button>
          ))}
          {onWakeScreen && (
            <button
              type="button"
              onClick={onWakeScreen}
              className="rounded bg-amber-500/20 px-2.5 py-0.5 text-[11px] text-amber-200 hover:bg-amber-500/35"
            >
              Wake Screen
            </button>
          )}
        </div>
      </BaseTransparentWidget>

      {mode === 'launcher_mode' ? (
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search installed applications..."
            className="w-full max-w-md rounded border border-white/15 bg-black/30 px-3 py-1.5 text-xs text-white placeholder:text-white/40 focus:outline-none"
          />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {filteredApps.map((app) => {
              const preferred = resolvePreferredSurfaceMode(app);
              const blocked =
                app.policyVerdict === 'hard_denied' ||
                app.policyVerdict === 'denied_by_allowlist' ||
                app.policyVerdict === 'trusted_machine_required';
              return (
                <BaseTransparentWidget
                  key={app.appId}
                  variant="node"
                  className="flex flex-col justify-between gap-2 rounded-md p-3"
                >
                  <div>
                    <div className="truncate text-xs font-medium text-white">{app.displayName}</div>
                    <div className="truncate font-mono text-[10px] text-white/50">{app.appId}</div>
                    <div className="mt-1 text-[10px] uppercase text-sky-300/80">
                      {app.kind} · {preferred}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={blocked}
                    onClick={() => onLaunchApp?.(app)}
                    className={`rounded px-2.5 py-1 text-[11px] font-medium ${
                      blocked
                        ? 'cursor-not-allowed bg-white/5 text-white/30'
                        : 'bg-sky-500/25 text-sky-100 hover:bg-sky-500/40'
                    }`}
                  >
                    {blocked ? app.policyVerdict ?? 'blocked' : 'Launch'}
                  </button>
                </BaseTransparentWidget>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="relative flex-1 overflow-hidden">
          {windows.map((win) => {
            const surface: AppSurface = surfaceByWindow.get(win.windowId) ?? {
              surfaceId: `surface-${win.windowId}`,
              windowId: win.windowId,
              instanceId: win.instanceId,
              appId: win.appId,
              mode: win.surfaceMode,
              attached: false,
            };
            return (
              <AppWindowFrame
                key={win.windowId}
                windowItem={win}
                surface={surface}
                application={appById.get(win.appId)}
                onFocus={onFocusWindow}
                onMinimize={onMinimizeWindow}
                onToggleMaximize={onToggleMaximizeWindow}
                onClose={onCloseWindow}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};
