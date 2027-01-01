import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { AtaverseRemoteModeDock } from './components/AtaverseRemoteModeDock';
import { installAtaxFetchObserver } from './utils/ataxRequestTracker';
import './index.css';

try {
  installAtaxFetchObserver();
} catch {
  // Never block initial app mount if the host environment restricts global patching.
}

function installAtaverseRemoteAgoraScopeInterceptor(): void {
  if (typeof window === 'undefined' || typeof window.fetch !== 'function') return;
  const w = window as unknown as Record<string, unknown>;
  if (w.__ATAVERSE_AGORA_SCOPE_FETCH_INSTALLED__) return;
  w.__ATAVERSE_AGORA_SCOPE_FETCH_INSTALLED__ = true;

  const originalFetch = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    try {
      const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      const isAgoraRoute =
        urlStr.includes('/api/substrate/remote-chat-groups') ||
        urlStr.includes('/api/substrate/remote-worker-messages');
      if (isAgoraRoute) {
        const params = new URLSearchParams(window.location.search);
        const scopeObj = (w.__ATAVERSE_REMOTE_SCOPE__ || null) as
          | { role?: string; email?: string; workerId?: string }
          | null;
        const isRemoteMode =
          params.get('mode') === 'remote' ||
          Boolean(w.__ATAVERSE_REMOTE__) ||
          scopeObj?.role === 'participant';

        if (isRemoteMode) {
          const email = (
            scopeObj?.email ||
            window.localStorage.getItem('ataverse_remote_email') ||
            ''
          ).trim().toLowerCase();
          const workerId = (
            scopeObj?.workerId ||
            window.localStorage.getItem('ataverse_remote_worker_id') ||
            ''
          ).trim();

          const headers = new Headers(
            init?.headers || (input instanceof Request ? input.headers : undefined)
          );
          headers.set('X-Ataverse-Remote-Role', 'participant');
          if (email) headers.set('X-Ataverse-Participant-Email', email);
          if (workerId) headers.set('X-Ataverse-Worker-Id', workerId);

          const resolved = new URL(urlStr, window.location.origin);
          if (!resolved.searchParams.has('scope')) {
            resolved.searchParams.set('scope', 'remote');
          }
          if (email && !resolved.searchParams.has('participantEmail')) {
            resolved.searchParams.set('participantEmail', email);
          }
          if (workerId && !resolved.searchParams.has('participantWorkerId')) {
            resolved.searchParams.set('participantWorkerId', workerId);
          }

          const nextInput =
            input instanceof Request ? new Request(resolved.toString(), input) : resolved.toString();
          return originalFetch(nextInput, { ...init, headers });
        }
      }
    } catch {
      // Fall through to original fetch if scope inspection fails.
    }
    return originalFetch(input, init);
  };
}

installAtaverseRemoteAgoraScopeInterceptor();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
    <AtaverseRemoteModeDock />
  </React.StrictMode>
);
