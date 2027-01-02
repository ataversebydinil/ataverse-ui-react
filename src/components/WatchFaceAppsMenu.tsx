import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Brain,
  Cpu,
  ExternalLink,
  HardDrive,
  Laptop,
  LayoutGrid,
  MessageSquare,
  RefreshCw,
  Rocket,
  Settings,
  Sparkles,
  Workflow,
  Wrench,
  X,
} from 'lucide-react';
import type { ActiveTab } from '../types/substrate';
import { BaseTransparentWidget } from './ui/BaseTransparentWidget';

interface LocalAppEntry {
  name: string;
  bundleId?: string;
  path?: string;
  running?: boolean;
}

export interface WatchFaceAppsMenuProps {
  onNavigateTab?: (tab: ActiveTab) => void;
  isRemote?: boolean;
}

interface ModuleShortcut {
  id: ActiveTab | 'local';
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  remoteOnly?: boolean;
}

const MODULE_SHORTCUTS: ModuleShortcut[] = [
  { id: 'brains', label: 'Brains', icon: Brain },
  { id: 'workflows', label: 'Workflows', icon: Workflow },
  { id: 'hydra', label: 'Hydra', icon: HardDrive },
  { id: 'ferna', label: 'Ferna', icon: Cpu },
  { id: 'terra', label: 'Terra', icon: Rocket },
  { id: 'deployments', label: 'Deployments', icon: Activity },
  { id: 'messages', label: 'Messages', icon: MessageSquare },
  { id: 'intelligence', label: 'Intelligence', icon: Sparkles },
  { id: 'skills', label: 'Skills', icon: Wrench },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'local', label: 'This Device', icon: Laptop, remoteOnly: true },
];

function getLocalApiUrl(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = (params.get('local_api') || '').trim();
    if (!raw) return null;
    const parsed = new URL(raw);
    if (parsed.hostname !== '127.0.0.1' && parsed.hostname !== 'localhost') return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

async function callLocalBridgeTool(localApi: string, name: string, args: Record<string, unknown> = {}) {
  const res = await fetch(`${localApi}/mcp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: Date.now(),
      method: 'tools/call',
      params: { name, arguments: args },
    }),
  });
  if (!res.ok) throw new Error(`Local bridge HTTP ${res.status}`);
  const data = (await res.json()) as {
    result?: {
      content?: Array<{ type?: string; text?: string }>;
      structuredContent?: unknown;
    };
    error?: { message?: string };
  };
  if (data.error) throw new Error(data.error.message || 'Local bridge error');
  if (data.result?.structuredContent) return data.result.structuredContent;
  const text = data.result?.content?.[0]?.text;
  if (typeof text === 'string' && text.trim()) {
    try {
      return JSON.parse(text);
    } catch {
      return { raw: text };
    }
  }
  return null;
}

function parseLocalApps(payload: unknown): LocalAppEntry[] {
  if (!payload || typeof payload !== 'object') return [];
  const obj = payload as Record<string, unknown>;
  const runningNames = new Set(
    typeof obj.running === 'string'
      ? obj.running.split(',').map((s) => s.trim()).filter(Boolean)
      : [],
  );
  const list = Array.isArray(obj.apps)
    ? obj.apps
    : Array.isArray(obj.items)
      ? obj.items
      : Array.isArray(obj.installed)
        ? obj.installed
        : Array.isArray(payload)
          ? payload
          : [];
  const out: LocalAppEntry[] = [];
  for (const item of list) {
    if (typeof item === 'string' && item.trim()) {
      const clean = item.trim();
      out.push({ name: clean, running: runningNames.has(clean) });
    } else if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>;
      const name = String(rec.name || rec.appName || rec.title || '').trim();
      if (!name) continue;
      out.push({
        name,
        bundleId: typeof rec.bundleId === 'string' ? rec.bundleId : undefined,
        path: typeof rec.path === 'string' ? rec.path : undefined,
        running: typeof rec.running === 'boolean' ? rec.running : runningNames.has(name),
      });
    }
  }
  return out.slice(0, 24);
}

export function WatchFaceAppsMenu({ onNavigateTab, isRemote = false }: WatchFaceAppsMenuProps) {
  const [open, setOpen] = useState(false);
  const [localApps, setLocalApps] = useState<LocalAppEntry[]>([]);
  const [loadingApps, setLoadingApps] = useState(false);
  const [appsError, setAppsError] = useState<string | null>(null);
  const [launchingName, setLaunchingName] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const localApi = useMemo(() => getLocalApiUrl(), []);
  const visibleModules = useMemo(
    () => MODULE_SHORTCUTS.filter((item) => !item.remoteOnly || isRemote),
    [isRemote],
  );

  const fetchLocalApps = useCallback(async () => {
    if (!localApi) return;
    setLoadingApps(true);
    setAppsError(null);
    try {
      const result = await callLocalBridgeTool(localApi, 'ataverse_app_list', {});
      setLocalApps(parseLocalApps(result));
    } catch (err) {
      setAppsError(err instanceof Error ? err.message : 'Unable to reach local apps bridge');
      setLocalApps([]);
    } finally {
      setLoadingApps(false);
    }
  }, [localApi]);

  useEffect(() => {
    if (open && localApi && localApps.length === 0 && !loadingApps) {
      void fetchLocalApps();
    }
  }, [open, localApi, localApps.length, loadingApps, fetchLocalApps]);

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

  const handleLaunchLocalApp = async (app: LocalAppEntry) => {
    if (!localApi) return;
    setLaunchingName(app.name);
    setAppsError(null);
    try {
      await callLocalBridgeTool(localApi, 'ataverse_app_launch', {
        app: app.name,
        name: app.name,
        ...(app.bundleId ? { bundle_id: app.bundleId } : {}),
        ...(app.path ? { path: app.path } : {}),
      });
      setOpen(false);
    } catch (err) {
      setAppsError(err instanceof Error ? err.message : `Failed to launch ${app.name}`);
    } finally {
      setLaunchingName(null);
    }
  };

  const handleModuleClick = (id: ActiveTab | 'local') => {
    setOpen(false);
    if (id === 'local') {
      (onNavigateTab as ((tab: string) => void) | undefined)?.('local');
      return;
    }
    onNavigateTab?.(id);
  };

  return (
    <div ref={containerRef} className="relative">
      <BaseTransparentWidget
        as="button"
        variant="seamless"
        data-testid="master-apps-menu-toggle"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Open apps menu"
        title="Apps menu"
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
          className="absolute right-0 top-10 z-[50] w-[280px] max-h-[70vh] overflow-y-auto rounded-xl border border-white/15 bg-[#080e1a]/88 p-3 text-white shadow-2xl backdrop-blur-xl"
        >
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-white/60">
              ATAVERSE Apps
            </span>
            <button
              type="button"
              aria-label="Close apps menu"
              onClick={() => setOpen(false)}
              className="rounded p-0.5 text-white/50 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {visibleModules.map((mod) => {
              const Icon = mod.icon;
              return (
                <button
                  key={mod.id}
                  type="button"
                  role="menuitem"
                  data-testid={`master-apps-item-${mod.id}`}
                  onClick={() => handleModuleClick(mod.id)}
                  className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-2 text-left text-xs text-white/90 transition-colors hover:border-white/25 hover:bg-white/[0.12] cursor-pointer"
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 text-sky-300/90" aria-hidden="true" />
                  <span className="truncate">{mod.label}</span>
                </button>
              );
            })}
          </div>

          {localApi && (
            <div className="mt-3 border-t border-white/10 pt-2.5">
              <div className="mb-1.5 flex items-center justify-between px-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-white/60">
                  Local Apps
                </span>
                <button
                  type="button"
                  aria-label="Refresh local apps"
                  onClick={() => void fetchLocalApps()}
                  disabled={loadingApps}
                  className="rounded p-0.5 text-white/50 hover:bg-white/10 hover:text-white disabled:opacity-40 cursor-pointer"
                >
                  <RefreshCw className={`h-3 w-3 ${loadingApps ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {appsError && (
                <p className="px-1 py-1 text-[11px] text-amber-300/85">{appsError}</p>
              )}

              {!loadingApps && !appsError && localApps.length === 0 && (
                <p className="px-1 py-1 text-[11px] text-white/45">
                  No local apps reported by bridge.
                </p>
              )}

              {localApps.length > 0 && (
                <div className="flex flex-col gap-1">
                  {localApps.map((app) => (
                    <button
                      key={`${app.bundleId || app.path || app.name}`}
                      type="button"
                      role="menuitem"
                      disabled={launchingName === app.name}
                      onClick={() => void handleLaunchLocalApp(app)}
                      className="flex items-center justify-between rounded-md px-2 py-1.5 text-left text-xs text-white/85 hover:bg-white/10 disabled:opacity-50 cursor-pointer"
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
                      <ExternalLink className="h-3 w-3 shrink-0 text-white/40" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
