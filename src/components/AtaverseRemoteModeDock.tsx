import React, { useEffect, useState } from 'react';

interface RemoteRuntimeInfo {
  platform: string;
  deviceLabel: string;
  cloudOrigin: string;
  localWorkflowExecution: boolean;
  bypassesSupabaseLedger: boolean;
  directMcpUrl: string;
  capabilities: {
    computerControl: boolean;
    uiAutomation: boolean;
    localMcpServer: boolean;
    localWorkflowEngine: boolean;
  };
}

declare global {
  interface Window {
    __ATAVERSE_REMOTE__?: Partial<RemoteRuntimeInfo>;
  }
}

function detectRemoteMode(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.__ATAVERSE_REMOTE__) return true;
  const params = new URLSearchParams(window.location.search);
  return params.get('mode') === 'remote' || params.get('ataverse_remote') === '1';
}

export const AtaverseRemoteModeDock: React.FC = () => {
  const [active, setActive] = useState<boolean>(() => detectRemoteMode());
  const [expanded, setExpanded] = useState(false);
  const [runtime, setRuntime] = useState<RemoteRuntimeInfo>(() => {
    const boot = (typeof window !== 'undefined' && window.__ATAVERSE_REMOTE__) || {};
    return {
      platform: boot.platform || 'desktop',
      deviceLabel: boot.deviceLabel || 'ataverse-remote',
      cloudOrigin: boot.cloudOrigin || 'https://ataverse.todadjp.workers.dev',
      localWorkflowExecution: boot.localWorkflowExecution !== false,
      bypassesSupabaseLedger: boot.bypassesSupabaseLedger !== false,
      directMcpUrl: boot.directMcpUrl || (typeof window !== 'undefined' ? `${window.location.origin}/mcp` : ''),
      capabilities: {
        computerControl: true,
        uiAutomation: true,
        localMcpServer: true,
        localWorkflowEngine: true,
        ...(boot.capabilities || {}),
      },
    };
  });
  const [email, setEmail] = useState(() => (typeof window !== 'undefined' ? window.localStorage.getItem('ataverse_remote_email') || '' : ''));
  const [deviceLabel, setDeviceLabel] = useState(runtime.deviceLabel);
  const [approvalId, setApprovalId] = useState<string | null>(null);
  const [approvalStatus, setApprovalStatus] = useState<string>('not_requested');
  const [cloudMcpUnlocked, setCloudMcpUnlocked] = useState<boolean>(false);
  const [directStatus, setDirectStatus] = useState<string>('ready');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (email.trim()) window.localStorage.setItem('ataverse_remote_email', email.trim());
    (window as unknown as Record<string, unknown>).__ATAVERSE_REMOTE_SCOPE__ = {
      role: 'remote_participant',
      participantEmail: email.trim(),
      participantWorkerId: deviceLabel.trim() || runtime.deviceLabel,
    };
  }, [email, deviceLabel, runtime.deviceLabel]);

  useEffect(() => {
    if (active) return;
    if (typeof window === 'undefined') return;
    const host = window.location.hostname;
    if (host !== '127.0.0.1' && host !== 'localhost') return;
    fetch('/api/remote/runtime')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && data.isAtaverseRemote) {
          setActive(true);
          setRuntime((prev) => ({ ...prev, ...data }));
          if (data.deviceLabel) setDeviceLabel(data.deviceLabel);
        }
      })
      .catch(() => {});
  }, [active]);

  if (!active) return null;

  const sendApprovalRequest = async () => {
    setBusy(true);
    try {
      const res = await fetch(`${runtime.cloudOrigin}/v1/remote/auth/request`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: email.trim() || `${deviceLabel}@ataverse.local`,
          device_label: deviceLabel.trim() || runtime.deviceLabel,
          platform: runtime.platform,
          requested_scopes: ['mcp:read', 'mcp:execute', 'mcp:direct', 'device:control'],
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.request?.request_id) {
        setApprovalId(data.request.request_id);
        setApprovalStatus(data.request.status || 'pending');
      } else {
        setApprovalStatus(data.error || `error_${res.status}`);
      }
    } catch {
      setApprovalStatus('network_error');
    } finally {
      setBusy(false);
    }
  };

  const checkApprovalStatus = async () => {
    if (!approvalId) return;
    setBusy(true);
    try {
      const res = await fetch(
        `${runtime.cloudOrigin}/v1/remote/auth/status?request_id=${encodeURIComponent(approvalId)}`
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setApprovalStatus(data.status || 'pending');
        setCloudMcpUnlocked(data.status === 'approved' || Boolean(data.approved));
      }
    } finally {
      setBusy(false);
    }
  };

  const registerDirectMcp = async () => {
    setBusy(true);
    try {
      const res = await fetch(`${runtime.cloudOrigin}/api/remote/register`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          workerId: deviceLabel.trim() || runtime.deviceLabel,
          platform: runtime.platform,
          hostname: deviceLabel.trim() || runtime.deviceLabel,
          directEndpointUrl: runtime.directMcpUrl,
          localWorkflowExecution: true,
          capabilities: runtime.capabilities,
        }),
      });
      const data = await res.json().catch(() => ({}));
      setDirectStatus(res.ok && data.ok ? 'registered_direct_mcp' : `register_failed_${res.status}`);
    } catch {
      setDirectStatus('network_error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 12,
        right: 12,
        zIndex: 9999,
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: 12,
        color: '#E2E8F0',
        background: 'rgba(11, 15, 20, 0.94)',
        border: '1px solid rgba(56, 189, 248, 0.45)',
        borderRadius: 10,
        padding: expanded ? '12px 14px' : '6px 10px',
        boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
        maxWidth: 360,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <span style={{ color: '#38BDF8', fontWeight: 600 }}>
          ATAVERSE Remote ({runtime.platform}) · On-Device Direct
        </span>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          style={{
            background: 'rgba(56, 189, 248, 0.16)',
            color: '#E0F2FE',
            border: '1px solid rgba(56, 189, 248, 0.4)',
            borderRadius: 6,
            padding: '2px 8px',
            cursor: 'pointer',
          }}
        >
          {expanded ? 'Hide' : 'Remote Controls'}
        </button>
      </div>

      {expanded && (
        <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ color: '#94A3B8', lineHeight: 1.4 }}>
            Backend: Shared Blood Core (On-Device DAG · No Supabase Ledger)
            <br />
            Direct MCP: <span style={{ color: '#7DD3FC' }}>{runtime.directMcpUrl}</span> (Zero Cloud Proxy)
            <br />
            Agora: Participant-scoped (only your direct &amp; group chats)
            <br />
            Cloud MCP: {cloudMcpUnlocked ? 'Email unlocked for ChatGPT / Gemini -> Cloud MCP' : 'Approve email to unlock ChatGPT / Gemini -> Cloud MCP'}
          </div>

          <input
            type="text"
            value={deviceLabel}
            onChange={(e) => setDeviceLabel(e.target.value)}
            placeholder="Device label (e.g. macbook-pro)"
            style={{
              background: '#0F172A',
              color: '#F8FAFC',
              border: '1px solid #334155',
              borderRadius: 6,
              padding: '5px 8px',
            }}
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Google account email for Cloud approval"
            style={{
              background: '#0F172A',
              color: '#F8FAFC',
              border: '1px solid #334155',
              borderRadius: 6,
              padding: '5px 8px',
            }}
          />

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              disabled={busy}
              onClick={sendApprovalRequest}
              style={{
                background: '#0284C7',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: 6,
                padding: '5px 9px',
                cursor: 'pointer',
              }}
            >
              Send Cloud Approval
            </button>
            {approvalId && (
              <button
                type="button"
                disabled={busy}
                onClick={checkApprovalStatus}
                style={{
                  background: '#1E293B',
                  color: '#E2E8F0',
                  border: '1px solid #475569',
                  borderRadius: 6,
                  padding: '5px 9px',
                  cursor: 'pointer',
                }}
              >
                Check Status
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={registerDirectMcp}
              style={{
                background: '#0F766E',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: 6,
                padding: '5px 9px',
                cursor: 'pointer',
              }}
            >
              Register Direct MCP
            </button>
          </div>

          <div style={{ color: '#CBD5E1' }}>
            Approval: <strong>{approvalStatus}</strong>
            {approvalId ? ` (${approvalId})` : ''} · Direct MCP: <strong>{directStatus}</strong>
          </div>
        </div>
      )}
    </div>
  );
};
