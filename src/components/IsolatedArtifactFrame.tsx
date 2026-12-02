import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  ArtifactInspectElement,
  ConsoleLogLevel,
  parseSandboxBridgeMessage,
} from '../utils/artifactPreview';

export type ArtifactViewportMode = 'desktop' | 'tablet' | 'mobile';
export type VisualAccentPreset = 'cyan' | 'amber' | 'emerald' | 'purple';
export type VisualPaddingPreset = 'compact' | 'normal' | 'spacious';

export interface IsolatedArtifactFrameHandle {
  evaluateExpression: (code: string) => boolean;
  reloadFrame: () => void;
}

interface IsolatedArtifactFrameProps {
  title: string;
  srcDoc: string;
  reloadKey: number;
  viewport: ArtifactViewportMode;
  isInspectMode: boolean;
  isVisualEditMode: boolean;
  visualAccent: VisualAccentPreset;
  visualPadding: VisualPaddingPreset;
  isSyncPending?: boolean;
  disablePointerEvents?: boolean;
  entryPath: string;
  runtimeLabel: string;
  onConsoleMessage: (entry: {
    level: ConsoleLogLevel;
    message: string;
    timestamp: number;
    source: 'sandbox';
  }) => void;
  onConsoleClear: () => void;
  onInspectSelect: (element: ArtifactInspectElement) => void;
  onRuntimeReady?: (title: string) => void;
}

const VIEWPORT_CONTAINER_CLASS: Record<ArtifactViewportMode, string> = {
  desktop: 'w-full h-full',
  tablet: 'w-[768px] max-w-full h-full shadow-2xl border-x border-slate-700/60 my-auto rounded-lg',
  mobile: 'w-[375px] max-w-full h-full shadow-2xl border-x border-slate-700/60 my-auto rounded-2xl overflow-hidden',
};

const VIEWPORT_LABEL: Record<ArtifactViewportMode, string> = {
  desktop: 'Full Width',
  tablet: '768px',
  mobile: '375px',
};

export const IsolatedArtifactFrame = forwardRef<
  IsolatedArtifactFrameHandle,
  IsolatedArtifactFrameProps
>(function IsolatedArtifactFrame(
  {
    title,
    srcDoc,
    reloadKey,
    viewport,
    isInspectMode,
    isVisualEditMode,
    visualAccent,
    visualPadding,
    isSyncPending = false,
    disablePointerEvents = false,
    entryPath,
    runtimeLabel,
    onConsoleMessage,
    onConsoleClear,
    onInspectSelect,
    onRuntimeReady,
  },
  ref
) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [frameBooting, setFrameBooting] = useState(true);
  const [localReloadNonce, setLocalReloadNonce] = useState(0);

  const onConsoleMessageRef = useRef(onConsoleMessage);
  const onConsoleClearRef = useRef(onConsoleClear);
  const onInspectSelectRef = useRef(onInspectSelect);
  const onRuntimeReadyRef = useRef(onRuntimeReady);

  useEffect(() => {
    onConsoleMessageRef.current = onConsoleMessage;
    onConsoleClearRef.current = onConsoleClear;
    onInspectSelectRef.current = onInspectSelect;
    onRuntimeReadyRef.current = onRuntimeReady;
  }, [onConsoleMessage, onConsoleClear, onInspectSelect, onRuntimeReady]);

  useEffect(() => {
    setFrameBooting(true);
  }, [srcDoc, reloadKey, localReloadNonce]);

  const syncBridgeModes = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage({ type: 'SANDBOX_SET_INSPECT', enabled: isInspectMode }, '*');
    if (isVisualEditMode) {
      win.postMessage(
        {
          type: 'SANDBOX_SET_VISUAL_TWEAKS',
          accent: visualAccent,
          padding: visualPadding,
        },
        '*'
      );
    }
  }, [isInspectMode, isVisualEditMode, visualAccent, visualPadding]);

  useEffect(() => {
    syncBridgeModes();
  }, [syncBridgeModes]);

  useImperativeHandle(
    ref,
    () => ({
      evaluateExpression: (code: string) => {
        const win = iframeRef.current?.contentWindow;
        if (!win) return false;
        win.postMessage({ type: 'SANDBOX_EVAL', code }, '*');
        return true;
      },
      reloadFrame: () => {
        setLocalReloadNonce((n) => n + 1);
      },
    }),
    []
  );

  // Strict message bridge listener verifying message source belongs to this isolated iframe
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const frameWindow = iframeRef.current?.contentWindow;
      if (frameWindow && event.source !== frameWindow) return;

      const parsed = parseSandboxBridgeMessage(event.data);
      if (!parsed) return;

      if (parsed.kind === 'console') {
        onConsoleMessageRef.current({
          level: parsed.level,
          message: parsed.message,
          timestamp: parsed.timestamp,
          source: 'sandbox',
        });
      } else if (parsed.kind === 'console_clear') {
        onConsoleClearRef.current();
      } else if (parsed.kind === 'inspect_select') {
        onInspectSelectRef.current(parsed.element);
      } else if (parsed.kind === 'runtime_ready') {
        setFrameBooting(false);
        onRuntimeReadyRef.current?.(parsed.title);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const compositeKey = `${reloadKey}_${localReloadNonce}`;

  return (
    <div className="relative flex-1 flex items-center justify-center p-2 min-h-0 w-full overflow-hidden">
      <div
        className={`mercury-crest-panel glass-surface-2 p-1.5 rounded-2xl transition-transform duration-200 flex flex-col ${VIEWPORT_CONTAINER_CLASS[viewport]}`}
      >
        {/* Minimal Sandbox Chrome Metadata Strip */}
        <div className="flex items-center justify-between px-2.5 py-1 text-[11px] font-mono text-slate-400 border-b border-white/10 shrink-0 gap-2">
          <div className="flex items-center gap-1.5 min-w-0 truncate">
            <span className="text-slate-200 font-medium truncate">{entryPath}</span>
            <span aria-hidden="true">·</span>
            <span className="uppercase text-cyan-300 shrink-0">{runtimeLabel}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
            <span>{VIEWPORT_LABEL[viewport]}</span>
            <span aria-hidden="true">·</span>
            <span className={isSyncPending || frameBooting ? 'text-amber-300' : 'text-emerald-300'}>
              {isSyncPending ? 'Bundling' : frameBooting ? 'Booting' : 'Ready'}
            </span>
          </div>
        </div>

        {/* Isolated Sandbox Iframe */}
        <div className="relative flex-1 min-h-0 w-full overflow-hidden rounded-b-xl bg-slate-950">
          {srcDoc.trim() ? (
            <iframe
              key={compositeKey}
              ref={iframeRef}
              title={title}
              data-testid="live-preview-iframe"
              srcDoc={srcDoc}
              sandbox="allow-scripts allow-forms allow-modals"
              onLoad={() => {
                setFrameBooting(false);
                syncBridgeModes();
              }}
              className={`w-full h-full border-none bg-slate-950 ${
                disablePointerEvents ? 'pointer-events-none' : ''
              }`}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center p-6 text-center text-xs font-mono text-slate-400">
              No renderable artifact in the active workspace. Select a file or run a snippet in Canvas.
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
