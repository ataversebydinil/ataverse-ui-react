export interface ProviderMetadataFieldSpec {
  key: string;
  label: string;
  type?: string;
  placeholder?: string;
  required?: boolean;
  options?: Array<{ value: string; label: string }>;
  defaultValue?: string;
  hint?: string;
}

export interface ProviderUiSpec {
  apiKeyUrl: string;
  apiKeyLinkLabel: string;
  accountIdLabel?: string;
  accountIdPlaceholder?: string;
  tokenLabel?: string;
  tokenPlaceholder: string;
  hint: string;
  freeTierNote?: string;
  metadataFields?: ProviderMetadataFieldSpec[];
}

export interface ProviderManifest {
  provider_id: string;
  label: string;
  capabilities: string[];
  quota_unit: string;
  quota_scope: string;
  ui: ProviderUiSpec;
  [key: string]: unknown;
}

export const ALL_PROVIDER_MANIFESTS: Record<string, ProviderManifest>;
export const CANONICAL_CAPABILITIES: readonly string[];
export const CAPABILITY_LABELS: Record<string, string>;
export const INFERENCE_PROVIDER_IDS: Set<string>;
export const PROVIDER_IDS: readonly string[];

export function getProviderManifest(providerId: string): ProviderManifest | undefined;
export function listProviderManifests(): ProviderManifest[];
export function resolveAccountCapabilities(account: Record<string, unknown>): string[];
