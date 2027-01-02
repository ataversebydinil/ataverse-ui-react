import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, LayoutGrid, RefreshCw, Search, X } from 'lucide-react';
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

function getBridgeEndpoints(isRemote: boolean): string[] {
  if (typeof window === 'undefined') return [];
  const endpoints: string[] = [];
  const addUnique = (url: string | null | undefined) => {
    if (!url) return;
    const trimmed = url.trim();
    if (!trimmed) return;
    if (!endpoints.includes(trimmed)) endpoints.push(trimmed);
  };

  try {
    const params = new URLSearchParams(window.location.search);

    // 1. Prefer HTTPS direct_mcp tunnel first when running on an HTTPS page (avoids macOS WKWebView mixed-content "Load failed")
    const rawDirect = (params.get('direct_mcp') || '').trim();
    if (rawDirect && !rawDirect.includes('Binary file')) {
      try {
        const parsedDirect = new URL(rawDirect);
        if (parsedDirect.protocol === 'https:' || parsedDirect.hostname === '127.0.0.1' || parsedDirect.hostname === 'localhost') {
          const mcpUrl = parsedDirect.pathname.endsWith('/mcp')
            ? parsedDirect.toString()
            : `${parsedDirect.origin}/mcp`;
          addUnique(mcpUrl);
        }
      } catch {
        // ignore invalid direct_mcp
      }
    }

    // 2. Explicit local_api loopback endpoint (http://127.0.0.1:4891)
    const rawLocal = (params.get('local_api') || '').trim();
    if (rawLocal) {
      try {
        const parsedLocal = new URL(rawLocal);
        if (parsedLocal.hostname === '127.0.0.1' || parsedLocal.hostname === 'localhost') {
          addUnique(`${parsedLocal.origin}/mcp`);
        }
      } catch {
        // ignore invalid local_api
      }
    }
  } catch {
    // ignore URL parse errors
  }

  // 3. Default local daemon port fallback when in remote mode
  if (isRemote && endpoints.length === 0) {
    addUnique('http://127.0.0.1:4891/mcp');
  }

  return endpoints;
}

async function callSingleEndpoint(endpoint: string, name: string, args: Record<string, unknown> = {}) {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: Date.now(),
      method: 'tools/call',
      params: { name, arguments: args },
    }),
  });
  if (!res.ok) throw new Error(`Bridge HTTP ${res.status}`);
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

async function callBridgeWithFallback(endpoints: string[], name: string, args: Record<string, unknown> = {}) {
  let lastErr: unknown = null;
  for (const endpoint of endpoints) {
    try {
      return await callSingleEndpoint(endpoint, name, args);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Unable to reach local apps bridge');
}

function parseLocalApps(payload: unknown): LocalAppEntry[] {
  if (!payload || typeof payload !== 'object') return [];
  const obj = payload as Record<string, unknown>;
  const runningNames = new Set(
    typeof obj.running === 'string'
      ? obj.running.split(',').map((s) => s.trim()).filter(Boolean)
      : Array.isArray(obj.running)
        ? obj.running.map((s) => String(s).trim()).filter(Boolean)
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
  const seen = new Set<string>();
  for (const item of list) {
    if (typeof item === 'string' && item.trim()) {
      const clean = item.trim();
      const key = clean.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ name: clean, running: runningNames.has(clean) });
    } else if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>;
      const name = String(rec.name || rec.appName || rec.title || '').trim();
      if (!name) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        name,
        bundleId: typeof rec.bundleId === 'string' ? rec.bundleId : undefined,
        path: typeof rec.path === 'string' ? rec.path : undefined,
        running: typeof rec.running === 'boolean' ? rec.running : runningNames.has(name),
      });
    }
  }
  out.sort((a, b) => {
    if (Boolean(a.running) !== Boolean(b.running)) return a.running ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
  return out.slice(0, 60);
}

export function WatchFaceAppsMenu({ isRemote = false }: WatchFaceAppsMenuProps) {
  const [open, setOpen] = useState(false);
  const [localApps, setLocalApps] = useState<LocalAppEntry[]>([]);
  const [query, setQuery] = useState('');
  const [loadingApps, setLoadingApps] = useState(false);
  const [appsError, setAppsError] = useState<string | null>(null);
  const [launchingName, setLaunchingName] = useState<string | null>(null);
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
      const result = await callBridgeWithFallback(endpoints, 'ataverse_app_list', {});
      setLocalApps(parseLocalApps(result));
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
    return localApps.filter((app) => app.name.toLowerCase().includes(q));
  }, [localApps, query]);

  const handleLaunchLocalApp = async (app: LocalAppEntry) => {
    if (endpoints.length === 0) return;
    setLaunchingName(app.name);
    setAppsError(null);
    try {
      await callBridgeWithFallback(endpoints, 'ataverse_app_launch', {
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
                  key={`${app.bundleId || app.path || app.name}`}
                  type="button"
                  role="menuitem"
                  disabled={launchingName === app.name}
                  onClick={() => void handleLaunchLocalApp(app)}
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
                  <ExternalLink className="h-3 w-3 shrink-0 text-white/40" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
