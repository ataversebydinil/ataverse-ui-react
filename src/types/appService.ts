// Canonical TypeScript mirror of KloksBLOOD app.v1 contract.
// Presentation layer owns rendering only; policy and lifecycle semantics live in AppService (app.v1).

export const APP_CONTRACT_VERSION = 'app.v1' as const;

export type AppPlatform = 'macos' | 'windows' | 'linux' | 'android' | 'ios' | 'web';
export type AppKind = 'native' | 'web_app' | 'hosted' | 'cli' | 'system';
export type AppInstanceState = 'starting' | 'running' | 'suspended' | 'terminated' | 'crashed';
export type SurfaceMode = 'native' | 'webview' | 'embedded' | 'stream' | 'snapshot' | 'external' | 'opaque';
export type PermissionState = 'granted' | 'denied' | 'prompt_required' | 'unsupported';
export type PolicyVerdict =
  | 'allowed'
  | 'denied_by_allowlist'
  | 'hard_denied'
  | 'trusted_machine_required'
  | 'permission_required';
export type OperationStatus =
  | 'supported'
  | 'unsupported'
  | 'permission_required'
  | 'temporarily_unavailable';
export type DesktopWorkspaceMode = 'launcher_mode' | 'workspace_mode';

export interface WindowBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface AppCapabilitySet {
  launchable: boolean;
  terminatable: boolean;
  windowManageable: boolean;
  accessibilityInspectable: boolean;
  capturable: boolean;
  inputInjectable: boolean;
}

export interface AppPermissionSummary {
  accessibility: PermissionState;
  screenRecording: PermissionState;
  automation: PermissionState;
}

export interface AppPolicy {
  trustedMachine: boolean;
  allowNativeApps: boolean;
  allowAnyInstalled: boolean;
  allowlist: string[];
  hardDeniedApps: string[];
}

export interface Application {
  appId: string;
  name: string;
  displayName: string;
  platform: AppPlatform;
  kind: AppKind;
  executable: string;
  bundleId?: string;
  packageId?: string;
  installPath?: string;
  icon?: string;
  version?: string;
  installed: boolean;
  surfaceModes: SurfaceMode[];
  capabilities: AppCapabilitySet;
  permissions?: AppPermissionSummary;
  policyVerdict?: PolicyVerdict;
}

export interface AppInstance {
  instanceId: string;
  appId: string;
  pid: number;
  state: AppInstanceState;
  startedAtMs: number;
  principalId: string;
  windowIds: string[];
}

export interface AppWindow {
  windowId: string;
  instanceId: string;
  appId: string;
  title: string;
  bounds: WindowBounds;
  monitor: string;
  zIndex: number;
  focused: boolean;
  minimized: boolean;
  maximized: boolean;
  surfaceMode: SurfaceMode;
}

export interface AppSurface {
  surfaceId: string;
  windowId: string;
  instanceId: string;
  appId: string;
  mode: SurfaceMode;
  attached: boolean;
  streamUrl?: string;
  snapshotDataUrl?: string;
  webviewUrl?: string;
  fallbackReason?: string;
}

export interface WorkspaceItem {
  surfaceId: string;
  appId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  z: number;
  minimized: boolean;
  maximized: boolean;
  pinned: boolean;
  visible: boolean;
}

export interface DeviceWorkspace {
  workspaceId: string;
  principalId: string;
  deviceId: string;
  name: string;
  items: WorkspaceItem[];
  active: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export function evaluateAppPolicy(policy: AppPolicy, appId: string): PolicyVerdict {
  const target = appId.trim();
  if (policy.hardDeniedApps.includes(target)) {
    return 'hard_denied';
  }
  if (!policy.trustedMachine) {
    return 'trusted_machine_required';
  }
  if (!policy.allowNativeApps) {
    return 'denied_by_allowlist';
  }
  if (policy.allowAnyInstalled) {
    return 'allowed';
  }
  return policy.allowlist.includes(target) ? 'allowed' : 'denied_by_allowlist';
}

export function resolvePreferredSurfaceMode(app: Application): SurfaceMode {
  const priority: SurfaceMode[] = ['webview', 'embedded', 'stream', 'snapshot', 'native', 'external', 'opaque'];
  for (const mode of priority) {
    if (app.surfaceModes.includes(mode)) {
      return mode;
    }
  }
  return 'opaque';
}
