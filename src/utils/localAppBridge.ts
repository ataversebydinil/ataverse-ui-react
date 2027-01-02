export interface LocalAppEntry {
  id: string;
  name: string;
  bundleId?: string;
  executable?: string;
  path?: string;
  running?: boolean;
  platform?: string;
  surfaceModes?: string[];
}

export interface HostedAppSession {
  id: string;
  app: LocalAppEntry;
  mode: 'expanded' | 'maximized' | 'widget';
  status: 'launching' | 'running' | 'error';
  pid?: number | null;
  instanceId?: string | null;
  platform?: string | null;
  snapshotDataUrl?: string | null;
  windowTitle?: string | null;
  lastUpdatedAt: number;
  error?: string | null;
  widgetOffset?: { x: number; y: number };
}

export function getBridgeEndpoints(isRemote: boolean): string[] {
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

    const rawDirect = (params.get('direct_mcp') || '').trim();
    if (rawDirect && !rawDirect.includes('Binary file')) {
      try {
        const parsedDirect = new URL(rawDirect);
        if (
          parsedDirect.protocol === 'https:' ||
          parsedDirect.hostname === '127.0.0.1' ||
          parsedDirect.hostname === 'localhost'
        ) {
          const mcpUrl = parsedDirect.pathname.endsWith('/mcp')
            ? parsedDirect.toString()
            : `${parsedDirect.origin}/mcp`;
          addUnique(mcpUrl);
        }
      } catch {
        // ignore invalid direct_mcp
      }
    }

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

  if (isRemote && endpoints.length === 0) {
    addUnique('http://127.0.0.1:4891/mcp');
  }

  return endpoints;
}

async function callSingleEndpoint(
  endpoint: string,
  name: string,
  args: Record<string, unknown> = {},
): Promise<unknown> {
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
      content?: Array<{ type?: string; text?: string; data?: string; mimeType?: string }>;
      structuredContent?: unknown;
    };
    error?: { code?: number; message?: string };
  };
  if (data.error) throw new Error(data.error.message || 'Local bridge error');
  if (data.result?.structuredContent) return data.result.structuredContent;
  const imgPart = data.result?.content?.find((c) => c.type === 'image' && typeof c.data === 'string');
  if (imgPart?.data) {
    return {
      imageDataUrl: `data:${imgPart.mimeType || 'image/png'};base64,${imgPart.data}`,
    };
  }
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

export async function callBridgeToolsWithFallback(
  endpoints: string[],
  toolAttempts: Array<{ name: string; args?: Record<string, unknown> }>,
): Promise<{ result: unknown; toolName: string; endpoint: string }> {
  let lastErr: unknown = null;
  for (const endpoint of endpoints) {
    for (const attempt of toolAttempts) {
      try {
        const result = await callSingleEndpoint(endpoint, attempt.name, attempt.args || {});
        return { result, toolName: attempt.name, endpoint };
      } catch (err) {
        lastErr = err;
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Unable to reach local apps bridge');
}

export function parseLocalApps(payload: unknown): LocalAppEntry[] {
  if (!payload || typeof payload !== 'object') return [];
  const obj = payload as Record<string, unknown>;
  const runningNames = new Set(
    typeof obj.running === 'string'
      ? obj.running
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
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
      out.push({ id: clean, name: clean, running: runningNames.has(clean) });
    } else if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>;
      const name = String(rec.display_name || rec.name || rec.appName || rec.title || rec.app_id || '').trim();
      if (!name) continue;
      const id = String(rec.app_id || rec.bundleId || rec.bundle_id || rec.package_id || rec.path || name).trim();
      const key = `${id.toLowerCase()}::${name.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        id,
        name,
        bundleId:
          typeof rec.bundleId === 'string'
            ? rec.bundleId
            : typeof rec.bundle_id === 'string'
              ? rec.bundle_id
              : typeof rec.package_id === 'string'
                ? rec.package_id
                : undefined,
        executable: typeof rec.executable === 'string' ? rec.executable : undefined,
        path:
          typeof rec.path === 'string'
            ? rec.path
            : typeof rec.install_path === 'string'
              ? rec.install_path
              : undefined,
        platform: typeof rec.platform === 'string' ? rec.platform : undefined,
        surfaceModes: Array.isArray(rec.surface_modes)
          ? rec.surface_modes.map((m) => String(m))
          : undefined,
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

export async function discoverLocalApps(endpoints: string[]): Promise<LocalAppEntry[]> {
  const { result } = await callBridgeToolsWithFallback(endpoints, [
    { name: 'app.discover', args: {} },
    { name: 'ataverse_app_list', args: {} },
  ]);
  return parseLocalApps(result);
}

export async function launchLocalApp(
  endpoints: string[],
  app: LocalAppEntry,
): Promise<{ pid?: number | null; instanceId?: string | null; platform?: string | null; raw?: unknown }> {
  const { result } = await callBridgeToolsWithFallback(endpoints, [
    {
      name: 'app.launch',
      args: {
        app_id: app.id,
        name: app.name,
        ...(app.bundleId ? { bundle_id: app.bundleId } : {}),
        ...(app.path ? { path: app.path } : {}),
      },
    },
    {
      name: 'ataverse_app_launch',
      args: {
        app: app.name,
        name: app.name,
        ...(app.bundleId ? { bundle_id: app.bundleId } : {}),
        ...(app.path ? { path: app.path } : {}),
      },
    },
  ]);

  const obj = (result && typeof result === 'object' ? result : {}) as Record<string, unknown>;
  const inst = (obj.instance && typeof obj.instance === 'object' ? obj.instance : obj) as Record<
    string,
    unknown
  >;
  return {
    pid: typeof inst.pid === 'number' ? inst.pid : null,
    instanceId: typeof inst.instance_id === 'string' ? inst.instance_id : null,
    platform: typeof inst.platform === 'string' ? inst.platform : app.platform || null,
    raw: result,
  };
}

export async function wakeLocalScreen(endpoints: string[]): Promise<unknown> {
  const { result } = await callBridgeToolsWithFallback(endpoints, [
    { name: 'screen.wake', args: {} },
    { name: 'ataverse_screen_unlock', args: {} },
  ]);
  return result;
}

export async function captureAppSurfaceSnapshot(
  endpoints: string[],
  app: LocalAppEntry,
): Promise<{ imageDataUrl?: string | null; windowTitle?: string | null }> {
  try {
    const { result } = await callBridgeToolsWithFallback(endpoints, [
      { name: 'surface.snapshot', args: { app_id: app.id, app: app.name } },
      { name: 'window.capture', args: { app_id: app.id, app: app.name } },
      { name: 'ataverse_screenshot', args: { app: app.name } },
    ]);
    const obj = (result && typeof result === 'object' ? result : {}) as Record<string, unknown>;
    if (typeof obj.imageDataUrl === 'string') {
      return { imageDataUrl: obj.imageDataUrl, windowTitle: app.name };
    }
    if (typeof obj.dataUrl === 'string') {
      return { imageDataUrl: obj.dataUrl, windowTitle: app.name };
    }
    if (typeof obj.base64 === 'string') {
      return {
        imageDataUrl: `data:${typeof obj.mimeType === 'string' ? obj.mimeType : 'image/png'};base64,${obj.base64}`,
        windowTitle: app.name,
      };
    }
  } catch {
    // Fallback to window.list
  }

  try {
    const { result } = await callBridgeToolsWithFallback(endpoints, [
      { name: 'window.list', args: {} },
    ]);
    const obj = (result && typeof result === 'object' ? result : {}) as Record<string, unknown>;
    if (Array.isArray(obj.windows)) {
      const match = obj.windows.find((w) => {
        if (!w || typeof w !== 'object') return false;
        const rec = w as Record<string, unknown>;
        const t = String(rec.title || rec.app || rec.name || '').toLowerCase();
        return t.includes(app.name.toLowerCase()) || t.includes(app.id.toLowerCase());
      }) as Record<string, unknown> | undefined;
      if (match) {
        return {
          imageDataUrl: null,
          windowTitle: String(match.title || app.name),
        };
      }
    }
  } catch {
    // ignore
  }

  return { imageDataUrl: null, windowTitle: app.name };
}
