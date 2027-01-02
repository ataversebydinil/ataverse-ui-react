import React from 'react';
import { BaseTransparentWidget } from '../ui/BaseTransparentWidget';
import { SurfaceHost } from './SurfaceHost';
import type { AppSurface, AppWindow, Application } from '../../types/appService';

export interface AppWindowFrameProps {
  windowItem: AppWindow;
  surface: AppSurface;
  application?: Application;
  onFocus?: (windowId: string) => void;
  onMinimize?: (windowId: string) => void;
  onToggleMaximize?: (windowId: string) => void;
  onClose?: (windowId: string) => void;
  onFocusNative?: (surface: AppSurface) => void;
  onRequestSnapshot?: (surface: AppSurface) => void;
  children?: React.ReactNode;
}

/**
 * Floating transparent application window frame built on BaseTransparentWidget.
 * Hosts an app.v1 SurfaceHost while delegating all lifecycle actions to AppService.
 */
export const AppWindowFrame: React.FC<AppWindowFrameProps> = ({
  windowItem,
  surface,
  application,
  onFocus,
  onMinimize,
  onToggleMaximize,
  onClose,
  onFocusNative,
  onRequestSnapshot,
  children,
}) => {
  if (windowItem.minimized) {
    return null;
  }

  const style: React.CSSProperties = windowItem.maximized
    ? {
        position: 'absolute',
        inset: 12,
        zIndex: windowItem.zIndex,
      }
    : {
        position: 'absolute',
        left: windowItem.bounds.x,
        top: windowItem.bounds.y,
        width: windowItem.bounds.width,
        height: windowItem.bounds.height,
        zIndex: windowItem.zIndex,
      };

  return (
    <BaseTransparentWidget
      variant="overlay"
      selected={windowItem.focused}
      role="dialog"
      aria-label={windowItem.title}
      data-app-window-id={windowItem.windowId}
      className="flex flex-col overflow-hidden rounded-lg"
      style={style}
      onPointerDown={() => onFocus?.(windowItem.windowId)}
    >
      <div className="flex items-center justify-between border-b border-white/10 bg-black/35 px-3 py-1.5 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate font-medium text-white/95">{windowItem.title}</span>
          <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] uppercase text-white/60">
            {surface.mode}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {onMinimize && (
            <button
              type="button"
              aria-label={`Minimize ${windowItem.title}`}
              onClick={() => onMinimize(windowItem.windowId)}
              className="h-5 w-5 rounded bg-white/10 text-[11px] text-white/80 hover:bg-white/20"
            >
              −
            </button>
          )}
          {onToggleMaximize && (
            <button
              type="button"
              aria-label={`Maximize ${windowItem.title}`}
              onClick={() => onToggleMaximize(windowItem.windowId)}
              className="h-5 w-5 rounded bg-white/10 text-[11px] text-white/80 hover:bg-white/20"
            >
              {windowItem.maximized ? '❐' : '□'}
            </button>
          )}
          {onClose && (
            <button
              type="button"
              aria-label={`Close ${windowItem.title}`}
              onClick={() => onClose(windowItem.windowId)}
              className="h-5 w-5 rounded bg-rose-500/25 text-[11px] text-rose-200 hover:bg-rose-500/40"
            >
              ×
            </button>
          )}
        </div>
      </div>

      <div className="relative flex-1 overflow-hidden">
        <SurfaceHost
          surface={surface}
          application={application}
          onFocusNative={onFocusNative}
          onRequestSnapshot={onRequestSnapshot}
        >
          {children}
        </SurfaceHost>
      </div>
    </BaseTransparentWidget>
  );
};
