import React, { Suspense, lazy } from 'react';
import {
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  AuditLedgerEntry,
  ChatMessage,
  ModelOption,
  Project,
} from '../../types';
import { CloudSandboxSpecs, CloudflareBindings } from '../../types/sandbox';
import { ControlPlaneState } from '../../utils/ingestionControlPlane';
import {
  ProjectBriefStatus,
  SpatialNavigationState,
  WorkspaceProjectRecord,
} from '../../utils/spatialNavigation';
import { WorkspaceTabType } from '../PreviewCanvas';
import {
  TransitionController,
  useSpatialController,
} from '../navigation/TransitionController';
import { CentralAI } from './CentralAI';
import { DirectionalPanel } from './DirectionalPanel';
import { CommandConsole } from './CommandConsole';
import { SystemTelemetry } from '../panels/SystemTelemetry';
import { ProjectWorkspace } from '../panels/ProjectWorkspace';
import { ToolLibrary } from '../panels/ToolLibrary';
const BentoCommandMatrix = lazy(() =>
  import('../panels/BentoCommandMatrix').then((m) => ({ default: m.BentoCommandMatrix }))
);
import type { EcosystemPillarId } from '../../utils/realistEcosystem';

interface SpatialNavigationProps {
  spatialState: SpatialNavigationState;
  setSpatialState: React.Dispatch<React.SetStateAction<SpatialNavigationState>>;
  workbenchOpen: boolean;
  onOpenWorkbench: (tab?: WorkspaceTabType) => void;
  selectedModel: ModelOption;
  availableModels: ModelOption[];
  selectedPersona: string;
  onSelectPersona: (persona: string) => void;
  isLoading: boolean;
  autonomousMode: boolean;
  onToggleAutonomousMode: () => void;
  autonomousStatus: string | null;
  onStopAutonomousLoop: () => void;
  pendingSyncCount: number;
  controlPlaneState: ControlPlaneState;
  specs: CloudSandboxSpecs;
  bindings: CloudflareBindings;
  watchTestStatus: {
    isRunning: boolean;
    passed: number;
    failed: number;
    total: number;
  } | null;
  project: Project;
  workspaceProjects: WorkspaceProjectRecord[];
  onSelectWorkspaceProject: (projectId: string) => void;
  onCreateWorkspaceProject: (input: {
    name: string;
    description: string;
    stack: string;
  }) => void;
  onSubmitProjectBrief: (
    projectId: string,
    brief: {
      title: string;
      objectives: string;
      constraints: string;
      targetStack: string;
    }
  ) => void;
  onReviewProjectBrief: (
    projectId: string,
    status: ProjectBriefStatus,
    reviewNotes: string
  ) => void;
  messages: ChatMessage[];
  onSendMessage: (prompt: string, persona?: string) => Promise<void>;
  onApplyAllFiles: (files: { path: string; content: string }[]) => void;
  onRunSnippetInCanvas?: (code: string, language?: string, filepath?: string) => void;
  auditLedger: AuditLedgerEntry[];
  externalPrompt?: string;
  onClearExternalPrompt?: () => void;
  consoleFocusNonce: number;
  onBumpConsoleFocus: () => void;
  onOpenSecurity: () => void;
  onOpenModelAllowlist: () => void;
  onOpenRealistSuite?: (pillar?: EcosystemPillarId) => void;
}

export const SpatialNavigation: React.FC<SpatialNavigationProps> = ({
  spatialState,
  setSpatialState,
  workbenchOpen,
  onOpenWorkbench,
  selectedModel,
  availableModels,
  selectedPersona,
  onSelectPersona,
  isLoading,
  autonomousMode,
  onToggleAutonomousMode,
  autonomousStatus,
  onStopAutonomousLoop,
  pendingSyncCount,
  controlPlaneState,
  specs,
  bindings,
  watchTestStatus,
  project,
  workspaceProjects,
  onSelectWorkspaceProject,
  onCreateWorkspaceProject,
  onSubmitProjectBrief,
  onReviewProjectBrief,
  messages,
  onSendMessage,
  onApplyAllFiles,
  onRunSnippetInCanvas,
  auditLedger,
  externalPrompt,
  onClearExternalPrompt,
  consoleFocusNonce,
  onBumpConsoleFocus,
  onOpenSecurity,
  onOpenModelAllowlist,
  onOpenRealistSuite,
}) => {
  const { navigate, toggleDirection, goHome, goBack } = useSpatialController(
    spatialState,
    setSpatialState
  );

  const activeDir = spatialState.activeDirection;
  const isHome = activeDir === 'HOME';
  const canGoBack = spatialState.history.length > 1;

  const handlePromptLaunch = (prompt: string) => {
    navigate('SOUTH');
    onBumpConsoleFocus();
    void onSendMessage(prompt, selectedPersona);
  };

  return (
    <TransitionController
      state={spatialState}
      setState={setSpatialState}
      onNavigate={navigate}
      disabled={workbenchOpen}
      className="relative flex-1 min-h-0 h-full w-full overflow-hidden flex flex-col lg:block"
    >
      {/* Persistent Central AI Anchor when a Cardinal Panel is expanded */}
      {!isHome && (
        <CentralAI
          activeDirection={activeDir}
          selectedModel={selectedModel}
          selectedPersona={selectedPersona}
          onSelectPersona={onSelectPersona}
          isProcessing={isLoading}
          autonomousMode={autonomousMode}
          onToggleAutonomousMode={onToggleAutonomousMode}
          autonomousStatus={autonomousStatus}
          pendingSyncCount={pendingSyncCount}
          onFocusConsole={() => {
            navigate('SOUTH');
            onBumpConsoleFocus();
          }}
          onGoHome={goHome}
        />
      )}

      {/* Directional Cardinal Edge Triggers (Desktop) */}
      <button
        type="button"
        data-testid="spatial-nav-north"
        aria-label={activeDir === 'NORTH' ? 'Close Telemetry' : 'Expand North System Telemetry'}
        onClick={() => toggleDirection('NORTH')}
        className={`mercury-press hidden lg:flex items-center justify-center w-9 h-6 rounded-full border absolute left-1/2 -translate-x-1/2 top-1 z-[35] cursor-pointer transition-all ${
          activeDir === 'NORTH'
            ? 'bg-cyan-500/25 border-cyan-300/60 text-cyan-100'
            : 'bg-slate-950/75 border-cyan-400/35 text-cyan-300 hover:border-cyan-300/70'
        }`}
      >
        <ChevronUp className={`w-4 h-4 transition-transform ${activeDir === 'NORTH' ? 'rotate-180' : ''}`} />
      </button>

      <button
        type="button"
        data-testid="spatial-nav-south"
        aria-label={activeDir === 'SOUTH' ? 'Close Console' : 'Expand South Command Console'}
        onClick={() => toggleDirection('SOUTH')}
        className={`mercury-press hidden lg:flex items-center justify-center w-9 h-6 rounded-full border absolute left-1/2 -translate-x-1/2 bottom-1 z-[35] cursor-pointer transition-all ${
          activeDir === 'SOUTH'
            ? 'bg-cyan-500/25 border-cyan-300/60 text-cyan-100'
            : 'bg-slate-950/75 border-cyan-400/35 text-cyan-300 hover:border-cyan-300/70'
        }`}
      >
        <ChevronDown className={`w-4 h-4 transition-transform ${activeDir === 'SOUTH' ? 'rotate-180' : ''}`} />
      </button>

      <button
        type="button"
        data-testid="spatial-nav-west"
        aria-label={activeDir === 'WEST' ? 'Close Project Workspace' : 'Expand West Project Workspace'}
        onClick={() => toggleDirection('WEST')}
        className={`mercury-press hidden lg:flex items-center justify-center w-7 h-10 rounded-full border absolute left-1.5 top-1/2 -translate-y-1/2 z-[35] cursor-pointer transition-all ${
          activeDir === 'WEST'
            ? 'bg-cyan-500/25 border-cyan-300/60 text-cyan-100'
            : 'bg-slate-950/75 border-cyan-400/35 text-cyan-300 hover:border-cyan-300/70'
        }`}
      >
        <ChevronLeft className={`w-4 h-4 transition-transform ${activeDir === 'WEST' ? 'rotate-180' : ''}`} />
      </button>

      <button
        type="button"
        data-testid="spatial-nav-east"
        aria-label={activeDir === 'EAST' ? 'Close Tool Library' : 'Expand East Tool Library'}
        onClick={() => toggleDirection('EAST')}
        className={`mercury-press hidden lg:flex items-center justify-center w-7 h-10 rounded-full border absolute right-1.5 top-1/2 -translate-y-1/2 z-[35] cursor-pointer transition-all ${
          activeDir === 'EAST'
            ? 'bg-cyan-500/25 border-cyan-300/60 text-cyan-100'
            : 'bg-slate-950/75 border-cyan-400/35 text-cyan-300 hover:border-cyan-300/70'
        }`}
      >
        <ChevronRight className={`w-4 h-4 transition-transform ${activeDir === 'EAST' ? 'rotate-180' : ''}`} />
      </button>

      {/* Embodied 8-Panel Chromatic Liquid-Glass Command Matrix (HOME Surface) */}
      <div
        aria-hidden={!isHome}
        inert={!isHome ? true : undefined}
        className={`relative z-10 flex-1 min-h-0 h-full overflow-y-auto lg:overflow-hidden transition-opacity duration-200 ${
          isHome ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        {/* Mobile Quick Cardinal Triggers (< lg) */}
        <div className="grid grid-cols-4 gap-1.5 px-3 pt-2 lg:hidden">
          {(['NORTH', 'WEST', 'EAST', 'SOUTH'] as const).map((dir) => (
            <button
              key={dir}
              type="button"
              onClick={() => navigate(dir)}
              className="py-1.5 px-2 rounded-lg bg-slate-950/80 border border-cyan-400/30 text-[10px] font-semibold text-cyan-200 text-center whitespace-nowrap"
            >
              {dir === 'NORTH'
                ? '↑ Telemetry'
                : dir === 'WEST'
                ? '← Projects'
                : dir === 'EAST'
                ? '→ Tools'
                : '↓ Console'}
            </button>
          ))}
        </div>

        <Suspense fallback={<div className="p-4 text-xs text-slate-400">Loading Command Matrix...</div>}>
          <BentoCommandMatrix
            selectedModel={selectedModel}
            availableModels={availableModels}
            selectedPersona={selectedPersona}
            onSelectPersona={onSelectPersona}
            isProcessing={isLoading}
            autonomousMode={autonomousMode}
            onToggleAutonomousMode={onToggleAutonomousMode}
            autonomousStatus={autonomousStatus}
            controlPlaneState={controlPlaneState}
            specs={specs}
            watchTestStatus={watchTestStatus}
            project={project}
            auditLedger={auditLedger}
            messages={messages}
            onNavigate={navigate}
            onOpenWorkbench={onOpenWorkbench}
            onOpenSecurity={onOpenSecurity}
            onOpenModelAllowlist={onOpenModelAllowlist}
            onOpenRealistSuite={onOpenRealistSuite}
            onSendConsolePrompt={handlePromptLaunch}
            onFocusConsole={onBumpConsoleFocus}
          />
        </Suspense>
      </div>

      {/* 4 Persistent Directional Panels moving smoothly around the Fixed CentralAI */}
      <DirectionalPanel
        direction="NORTH"
        isActive={activeDir === 'NORTH'}
        onClose={goHome}
        onBack={goBack}
        canGoBack={canGoBack}
        onExpandWorkbench={() => onOpenWorkbench('metrics')}
        expandLabel="Full Metrics"
      >
        <SystemTelemetry
          specs={specs}
          controlPlaneState={controlPlaneState}
          watchTestStatus={watchTestStatus}
          onOpenFullMetrics={() => onOpenWorkbench('metrics')}
        />
      </DirectionalPanel>

      <DirectionalPanel
        direction="WEST"
        isActive={activeDir === 'WEST'}
        onClose={goHome}
        onBack={goBack}
        canGoBack={canGoBack}
        onExpandWorkbench={() => onOpenWorkbench('preview')}
        expandLabel="Open Workbench"
      >
        <ProjectWorkspace
          projects={workspaceProjects}
          activeProjectId={project.id}
          onSelectProject={onSelectWorkspaceProject}
          onCreateProject={onCreateWorkspaceProject}
          onSubmitBrief={onSubmitProjectBrief}
          onReviewBrief={onReviewProjectBrief}
          onOpenWorkbench={(tab) => onOpenWorkbench(tab || 'preview')}
        />
      </DirectionalPanel>

      <DirectionalPanel
        direction="EAST"
        isActive={activeDir === 'EAST'}
        onClose={goHome}
        onBack={goBack}
        canGoBack={canGoBack}
        onExpandWorkbench={() => onOpenWorkbench('testing')}
        expandLabel="Test Runner"
      >
        <ToolLibrary
          onApplyCreatedFile={(f) => onApplyAllFiles([f])}
          onOpenWorkbench={(tab) => onOpenWorkbench(tab)}
          onFocusConsole={(prompt) => {
            navigate('SOUTH');
            onBumpConsoleFocus();
            if (prompt) {
              void onSendMessage(prompt, selectedPersona);
            }
          }}
        />
      </DirectionalPanel>

      <DirectionalPanel
        direction="SOUTH"
        isActive={activeDir === 'SOUTH'}
        onClose={goHome}
        onBack={goBack}
        canGoBack={canGoBack}
        onExpandWorkbench={() => onOpenWorkbench('split')}
        expandLabel="Split Canvas"
      >
        <CommandConsole
          messages={messages}
          onSendMessage={onSendMessage}
          isLoading={isLoading}
          selectedPersona={selectedPersona}
          activeModelName={selectedModel.name}
          files={project.files}
          specs={specs}
          bindings={bindings}
          autonomousMode={autonomousMode}
          onToggleAutonomousMode={onToggleAutonomousMode}
          autonomousStatus={autonomousStatus}
          onStopAutonomousLoop={onStopAutonomousLoop}
          onOpenPreviewSplit={() => onOpenWorkbench('split')}
          onRunSnippetInCanvas={onRunSnippetInCanvas}
          onApplyAllFiles={onApplyAllFiles}
          externalPrompt={externalPrompt}
          onClearExternalPrompt={onClearExternalPrompt}
          focusNonce={consoleFocusNonce}
        />
      </DirectionalPanel>
    </TransitionController>
  );
};
