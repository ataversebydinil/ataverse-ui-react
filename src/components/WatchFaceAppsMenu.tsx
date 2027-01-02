import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppWindow, LayoutGrid, RefreshCw, Search, X } from 'lucide-react';
import type { ActiveTab } from '../types/substrate';
import {
  discoverLocalApps,
  getBridgeEndpoints,
  launchLocalApp,
  type LocalAppEntry,
} from '../utils/localAppBridge';
import { BaseTransparentWidget } from './ui/BaseTransparentWidget';

export interface WatchFaceAppsMenuProps {
  onNavigateTab?: (tab: ActiveTab) => void;
  isRemote?: boolean;
  onLaunchApp?: (app: LocalAppEntry) => void;
}

export function WatchFaceAppsMenu({
  isRemote = false,
  onLaunchApp,
}: WatchFaceAppsMenuProps) {
  const [open, setOpen] = useState(false);
  const [localApps, setLocalApps] = useState<LocalAppEntry[]>([]);
  const [query, setQuery] = useState('');
  const [loadingApps, setLoadingApps] = useState(false);
  const [appsError, setAppsError] = useState<string | null>(null);
  const [launchingId, setLaunchingId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const endpoints = useMemo(() => getBridgeEndpoints(isRemote), [isRemote]);

  const fetchLocalApps = useCallback(async () => {
    if (endpoints.length === 0) {
      setAppsError('No local device bridge connected.');
      setLocalApps([]);
      return;
    }
    setLoadingApps(true);
    setAppsError(null);
    try {
      const apps = await discoverLocalApps(endpoints);
      setLocalApps(apps);
    } catch (err) {
      setAppsError(err instanceof Error ? err.message : 'Unable to reach local apps bridge');
      setLocalApps([]);
    } finally {
      setLoadingApps(false);
    }
  }, [endpoints]);

  useEffect(() => {
    if (open && localApps.length === 0 && !loadingApps) {
      void fetchLocalApps();
    }
  }, [open, localApps.length, loadingApps, fetchLocalApps]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const filteredApps = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return localApps;
    return localApps.filter(
      (app) =>
        app.name.toLowerCase().includes(q) ||
        app.id.toLowerCase().includes(q),
    );
  }, [localApps, query]);

  const handleSelectLocalApp = async (app: LocalAppEntry) => {
    if (onLaunchApp) {
      setOpen(false);
      onLaunchApp(app);
      return;
    }
    if (endpoints.length === 0) return;
    setLaunchingId(app.id);
    setAppsError(null);
    try {
      await launchLocalApp(endpoints, app);
      setOpen(false);
    } catch (err) {
      setAppsError(err instanceof Error ? err.message : `Failed to launch ${app.name}`);
    } finally {
      setLaunchingId(null);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <BaseTransparentWidget
        as="button"
        variant="seamless"
        data-testid="master-apps-menu-toggle"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Open local apps menu"
        title="Local Apps"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className={`inline-flex h-8 items-center gap-1.5 rounded-sm px-2 text-xs font-medium tracking-wide transition-opacity cursor-pointer ${
          open
            ? 'text-white opacity-100'
            : 'text-white/75 opacity-80 hover:text-white hover:opacity-100'
        }`}
      >
        <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Apps</span>
      </BaseTransparentWidget>

      {open && (
        <div
          role="menu"
          data-testid="master-apps-menu-popover"
          data-allow-scroll="true"
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute right-0 top-10 z-[50] w-[280px] max-h-[70vh] flex flex-col rounded-xl border border-white/15 bg-[#080e1a]/92 p-3 text-white shadow-2xl backdrop-blur-xl"
        >
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-white/60">
              Local Apps
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Refresh local apps"
                onClick={() => void fetchLocalApps()}
                disabled={loadingApps}
                className="rounded p-0.5 text-white/50 hover:bg-white/10 hover:text-white disabled:opacity-40 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingApps ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                aria-label="Close apps menu"
                onClick={() => setOpen(false)}
                className="rounded p-0.5 text-white/50 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {localApps.length > 6 && (
            <div className="relative mb-2">
              <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/40" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter local apps..."
                className="w-full rounded-lg border border-white/10 bg-white/[0.06] py-1.5 pl-7 pr-2 text-xs text-white placeholder:text-white/40 focus:border-white/25 focus:outline-none"
              />
            </div>
          )}

          {appsError && (
            <p className="px-1 py-1 text-[11px] text-amber-300/90">{appsError}</p>
          )}

          {loadingApps && localApps.length === 0 && (
            <p className="px-1 py-2 text-[11px] text-white/55">Loading local apps...</p>
          )}

          {!loadingApps && !appsError && filteredApps.length === 0 && (
            <p className="px-1 py-2 text-[11px] text-white/45">
              {localApps.length === 0 ? 'No local apps reported by this machine.' : 'No matching apps.'}
            </p>
          )}

          {filteredApps.length > 0 && (
            <div data-allow-scroll="true" className="flex flex-col gap-1 overflow-y-auto pr-0.5">
              {filteredApps.map((app) => (
                <button
                  key={`${app.id}-${app.name}`}
                  type="button"
                  role="menuitem"
                  disabled={launchingId === app.id}
                  onClick={() => void handleSelectLocalApp(app)}
                  className="flex items-center justify-between rounded-md px-2 py-1.5 text-left text-xs text-white/90 hover:bg-white/10 disabled:opacity-50 cursor-pointer"
                >
                  <span className="flex items-center gap-2 truncate">
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                        app.running ? 'bg-emerald-400' : 'bg-white/25'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{app.name}</span>
                  </span>
                  <AppWindow className="h-3 w-3 shrink-0 text-sky-300/70" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
