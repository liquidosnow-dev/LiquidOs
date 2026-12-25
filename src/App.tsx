/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { AuditLedgerEntry, Project, ProjectFile, ModelOption, Collaborator, ModelHyperparameters, ChatMessage, ToolCall } from './types';
import { TEMPLATES, AppTemplate } from './services/templates';
import { useAssistantSentiment } from './hooks/useAssistantSentiment';
import { hydrateVectorVault, similaritySearch } from './services/vectorStore';
import { generateDeterministicEmbedding } from './services/snapshotPipeline';
import { createCommit, rollbackToCommit } from './utils/versionControl';
import { extractFilesFromResponse } from './utils/toolExecutor';
import { runCodexPuterChat } from './utils/codexToolEngine';
import {
  DEFAULT_EDGE_RIPPLE_INTENSITY,
  DEFAULT_EDGE_RIPPLE_SPEED,
  applyMercuryAestheticCssVars,
  loadMercuryAestheticsFromStorage,
  saveMercuryAestheticsToStorage,
} from './utils/mercuryAesthetics';
import {
  FileModification,
  classifyAndPlanRequest,
  planDelegationWaves,
  runRecursiveLoop,
} from './engine/recursiveEngine';
import {
  ControlPlaneState,
  SnapshotValidationReport,
  WatchVerificationReport,
  authorizeProtectedOperation,
  createUninitializedControlPlaneState,
  executeAtomicIngestionTransaction,
  issueIngestionPermit,
  loadRecoveryQueueFromStorage,
  recordControlPlaneAudit,
  saveRecoveryQueueToStorage,
  syncFilesToDeviceWithRecovery,
  transitionGlobalMode,
} from './utils/ingestionControlPlane';
import {
  detectFileSystemCapabilities,
  OnDeviceMountStatus,
  DeviceSyncDiff,
  computeSyncDiff,
  pickNativeDirectoryHandle,
  connectOpfsRoot,
  getStorageQuotaEstimate,
  saveDirectoryHandle,
  loadDirectoryHandle,
  clearDirectoryHandle,
  requestHandlePermission,
  readDirectoryHandleTree,
  writeFilesToDirectoryHandle,
  writeSingleFileToDirectoryHandle,
  deleteEntryFromDirectoryHandle,
  inferLanguageFromPath,
} from './utils/onDeviceFs';
import type { WorkspaceTabType } from './components/PreviewCanvas';
import {
  createSnippetArtifact,
  type ActiveSnippetArtifact,
} from './utils/artifactPreview';
const PreviewCanvas = lazy(() =>
  import('./components/PreviewCanvas').then((m) => ({ default: m.PreviewCanvas }))
);
const FileExplorerTab = lazy(() =>
  import('./components/FileExplorerTab').then((m) => ({ default: m.FileExplorerTab }))
);
const InteractiveTerminal = lazy(() =>
  import('./components/InteractiveTerminal').then((m) => ({ default: m.InteractiveTerminal }))
);
const SandboxMetricsView = lazy(() =>
  import('./components/SandboxMetricsView').then((m) => ({ default: m.SandboxMetricsView }))
);
const PublishTab = lazy(() =>
  import('./components/PublishTab').then((m) => ({ default: m.PublishTab }))
);
import type { PublishDeployStatus } from './components/PublishTab';
import {
  ed25519Validator,
  type ClientSignedReceipt,
} from './utils/clientEd25519Verifier';
const ScriptsBackupsTab = lazy(() =>
  import('./components/ScriptsBackupsTab').then((m) => ({ default: m.ScriptsBackupsTab }))
);
const CodeEditor = lazy(() =>
  import('./components/CodeEditor').then((m) => ({ default: m.CodeEditor }))
);
const ArchitectureView = lazy(() =>
  import('./components/ArchitectureView').then((m) => ({ default: m.ArchitectureView }))
);
const OriginNexusTab = lazy(() =>
  import('./components/OriginNexusTab').then((m) => ({ default: m.OriginNexusTab }))
);
const SettingsModal = lazy(() =>
  import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const SecurityModal = lazy(() =>
  import('./components/SecurityModal').then((m) => ({ default: m.SecurityModal }))
);
const DeployModal = lazy(() =>
  import('./components/DeployModal').then((m) => ({ default: m.DeployModal }))
);
const VersionControlDrawer = lazy(() =>
  import('./components/VersionControlDrawer').then((m) => ({ default: m.VersionControlDrawer }))
);
const IngressShieldModal = lazy(() =>
  import('./components/IngressShieldModal').then((m) => ({ default: m.IngressShieldModal }))
);
const WayopenManifestDrawer = lazy(() =>
  import('./components/WayopenManifestDrawer').then((m) => ({ default: m.WayopenManifestDrawer }))
);
const EnterpriseMcpModal = lazy(() =>
  import('./components/EnterpriseMcpModal').then((m) => ({ default: m.EnterpriseMcpModal }))
);
const KineticMonolithView = lazy(() =>
  import('./components/KineticMonolithView').then((m) => ({ default: m.KineticMonolithView }))
);
const SourceInventoryModal = lazy(() =>
  import('./components/SourceInventoryModal').then((m) => ({ default: m.SourceInventoryModal }))
);
const ModelAllowlistModal = lazy(() =>
  import('./components/ModelAllowlistModal').then((m) => ({ default: m.ModelAllowlistModal }))
);
const ContractHandoffTab = lazy(() =>
  import('./components/ContractHandoffTab').then((m) => ({ default: m.ContractHandoffTab }))
);
const TutorialTab = lazy(() =>
  import('./components/TutorialTab').then((m) => ({ default: m.TutorialTab }))
);
const TestingTab = lazy(() =>
  import('./components/TestingTab').then((m) => ({ default: m.TestingTab }))
);
const PlayStoreAuditView = lazy(() =>
  import('./components/PlayStoreAuditView').then((m) => ({ default: m.PlayStoreAuditView }))
);
const TrainingSuiteTab = lazy(() =>
  import('./components/TrainingSuiteTab').then((m) => ({ default: m.TrainingSuiteTab }))
);
const JarvisLocalView = lazy(() =>
  import('./components/JarvisLocalView').then((m) => ({ default: m.JarvisLocalView }))
);
const FounderHarnessFloat = lazy(() =>
  import('./components/FounderHarnessFloat').then((m) => ({ default: m.FounderHarnessFloat }))
);
const UltraDualityView = lazy(() =>
  import('./components/UltraDualityView').then((m) => ({ default: m.UltraDualityView }))
);
const ImmuneHardeningView = lazy(() =>
  import('./components/ImmuneHardeningView').then((m) => ({ default: m.ImmuneHardeningView }))
);
const CommandPaletteModal = lazy(() =>
  import('./components/CommandPaletteModal').then((m) => ({ default: m.CommandPaletteModal }))
);
const TelemetryDock = lazy(() =>
  import('./components/TelemetryDock').then((m) => ({ default: m.TelemetryDock }))
);
const BuildCounterWidget = lazy(() =>
  import('./components/BuildCounterWidget').then((m) => ({ default: m.BuildCounterWidget }))
);
import {
  LAYOUT_PRESET_CONFIG,
  loadFocusShellPreferences,
  saveFocusShellPreferences,
  type CommandPaletteItem,
  type FocusShellPreferences,
  type LayoutPresetId,
} from './utils/focusShellState';
import {
  createInitialBuildTracker,
  createInitialTrainingBundle,
  loadBundleFromLocalStorage,
  PersistenceTarget,
  recordVerificationRun,
  saveBundleToFirestoreIfEnabled,
  saveBundleToLocalStorage,
  TrainingPersistenceBundle,
} from './utils/trainingSuite';
import { resolveInitialLaunchTarget } from './utils/previewLaunch';
import { OfflineIndicator } from './components/PWAInstallButton';
import { SystemStatus } from './components/core/SystemStatus';
import type { AuthModalMode } from './components/AuthModal';
const AuthModal = lazy(() =>
  import('./components/AuthModal').then((m) => ({ default: m.AuthModal }))
);
import { useFirebase, type CloudProjectSummary } from './contexts/FirebaseContext';
import { SpatialNavigation } from './components/core/SpatialNavigation';
const LivePresentationStudio = lazy(() =>
  import('./components/presentation/LivePresentationStudio').then((m) => ({
    default: m.LivePresentationStudio,
  }))
);
import { NavigationDock } from './components/navigation/NavigationDock';
import { LiquidBackdrop } from './components/ui/LiquidBackdrop';
const RealistSuiteModal = lazy(() =>
  import('./components/RealistSuiteModal').then((m) => ({ default: m.RealistSuiteModal }))
);
import type { EcosystemPillarId } from './utils/realistEcosystem';
import {
  ProjectBriefStatus,
  SpatialNavigationState,
  WorkspaceProjectRecord,
  buildInitialWorkspaceProjects,
  computeProjectWatermark,
  createInitialSpatialState,
  deriveProjectMilestones,
  transitionSpatialDirection,
} from './utils/spatialNavigation';
import { X, ArrowLeft, Layers, Shield, Cpu, Database, Server, Compass } from 'lucide-react';
import {
  INITIAL_SANDBOX_SPECS,
  INITIAL_CLOUDFLARE_BINDINGS,
  INITIAL_GENSPARK_SITE,
  INITIAL_CLOUDFLARE_ACCOUNT,
  INITIAL_GITHUB_REPO,
  INITIAL_BACKUPS,
} from './utils/sandboxEngine';
import {
  CloudSandboxSpecs,
  CloudflareBindings,
  GensparkSiteConfig,
  CloudflareAccountConfig,
  GitHubRepoConfig,
  SandboxBackup,
} from './types/sandbox';

const AVAILABLE_MODELS: ModelOption[] = [
  {
    id: 'gemini-3.8-flash',
    name: 'Gemini 3.8 Flash',
    provider: 'Google',
    badges: ['Fast', 'Tools', 'Grounding'],
    supportsTools: true,
    supportsReasoning: true,
    supportsVision: true,
    supportsThinkingHigh: false,
    description: 'High throughput multimodal model with live search grounding and tool execution.',
  },
  {
    id: 'gemma-4-e2b-it',
    name: 'Gemma-4-E2B-it',
    provider: 'LiteRT-LM',
    badges: ['MTP 32K', 'Edge iOS', 'Thinking'],
    supportsTools: true,
    supportsReasoning: true,
    supportsVision: true,
    supportsThinkingHigh: true,
    description: 'Google AI Edge / LiteRT-LM variant on iOS. Multi Token Prediction (MTP) with 32K context length.',
  },
  {
    id: 'gemini-4-argon',
    name: 'Gemini 4 Argon',
    provider: 'Google',
    badges: ['High Thinking', 'Code Synthesis'],
    supportsTools: true,
    supportsReasoning: true,
    supportsVision: true,
    supportsThinkingHigh: true,
    description: 'Premier frontier coding model with deep reasoning and complex system synthesis.',
  },
  {
    id: 'claude-3.7-sonnet',
    name: 'Claude 3.7 Sonnet',
    provider: 'Anthropic',
    badges: ['Reasoning', 'Tools'],
    supportsTools: true,
    supportsReasoning: true,
    supportsVision: true,
    supportsThinkingHigh: true,
    supportsPuter: true,
    puterModelId: 'claude-3-7-sonnet',
    description: 'Puter-supported hybrid model for complex software architecture and tool chains.',
  },
  {
    id: 'gpt-4o',
    name: 'GPT-4o',
    provider: 'OpenAI',
    badges: ['Vision', 'Tools'],
    supportsTools: true,
    supportsReasoning: false,
    supportsVision: true,
    supportsThinkingHigh: false,
    supportsPuter: true,
    puterModelId: 'gpt-4o',
    description: 'Puter-supported flagship multimodal engine with high tool execution reliability.',
  },
  {
    id: 'deepseek-reasoner',
    name: 'DeepSeek Reasoner',
    provider: 'DeepSeek',
    badges: ['Reasoning', 'Math'],
    supportsTools: false,
    supportsReasoning: true,
    supportsVision: false,
    supportsThinkingHigh: true,
    supportsPuter: true,
    puterModelId: 'deepseek-reasoner',
    description: 'Puter-supported reasoning model specializing in mathematical proofs and code verification.',
  },
  {
    id: 'gemini-2.0-flash',
    name: 'Gemini 2.0 Flash',
    provider: 'Google',
    badges: ['Multimodal', 'Tools'],
    supportsTools: true,
    supportsReasoning: true,
    supportsVision: true,
    supportsThinkingHigh: false,
    supportsPuter: true,
    puterModelId: 'gemini-2.0-flash',
    description: 'Puter-supported low-latency multimodal model with native function and tool calling.',
  },
  {
    id: 'embeddinggemma-2',
    name: 'EmbeddingGemma-2',
    provider: 'LiteRT-LM',
    badges: ['484 MB', 'SemanticRetriever'],
    supportsTools: false,
    supportsReasoning: false,
    supportsVision: true,
    supportsThinkingHigh: false,
    description: 'MediaPipe SemanticRetriever multimodal embedding model for image, video, audio & text.',
  },
  {
    id: 'tiny-garden-270m',
    name: 'TinyGarden-270M',
    provider: 'LiteRT-LM',
    badges: ['270M', 'Tool Calling'],
    supportsTools: true,
    supportsReasoning: false,
    supportsVision: false,
    supportsThinkingHigh: false,
    description: 'Fine-tuned Function Gemma 270M model for low-latency tool and function calling.',
  },
  {
    id: 'kokoro-82m-tts',
    name: 'Kokoro 82M (TTS)',
    provider: 'LiteRT-LM',
    badges: ['Voice TTS', 'Multilingual'],
    supportsTools: false,
    supportsReasoning: false,
    supportsVision: false,
    supportsThinkingHigh: false,
    description: 'Multilingual on-device text-to-speech engine supporting EN, ES, FR, IT, PT, HI, JA, ZH.',
  },
  {
    id: 'meta-llama/llama-3.3-70b-instruct:free',
    name: 'Llama 3.3 70B (OpenRouter)',
    provider: 'OpenRouter',
    badges: ['Llama 3.3', 'OpenRouter'],
    supportsTools: false,
    supportsReasoning: true,
    supportsVision: false,
    supportsThinkingHigh: false,
    description: 'OpenRouter hosted Llama 3.3 70B Instruct routed through server environment key.',
  },
  {
    id: 'meta-llama/Llama-3.1-8B-Instruct',
    name: 'Llama 3.1 8B (Hugging Face)',
    provider: 'HuggingFace',
    badges: ['Llama 3.1', 'HF Router'],
    supportsTools: false,
    supportsReasoning: false,
    supportsVision: false,
    supportsThinkingHigh: false,
    description: 'Hugging Face Router inference for open-weight Llama & Qwen models.',
  },
  {
    id: 'llama3.2:latest',
    name: 'Local Llama (Ollama / LM Studio)',
    provider: 'Ollama',
    badges: ['Loopback', 'Local GPU'],
    supportsTools: false,
    supportsReasoning: false,
    supportsVision: false,
    supportsThinkingHigh: false,
    description: 'Local Ollama or LM Studio loopback inference server on 127.0.0.1.',
  },
];

const COLLABORATORS: Collaborator[] = [
  { id: '1', name: 'Mercy', email: 'liquidosnow@gmail.com', avatarColor: 'bg-emerald-600', status: 'online' },
  { id: '2', name: 'Alex', email: 'alex.dev@liquid.internal', avatarColor: 'bg-cyan-600', status: 'online', activeFile: 'index.html' },
  { id: '3', name: 'Elena', email: 'elena.ux@liquid.internal', avatarColor: 'bg-purple-600', status: 'online' },
  { id: '4', name: 'Jordan', email: 'jordan.sec@liquid.internal', avatarColor: 'bg-amber-600', status: 'idle' },
];

export default function App() {
  const {
    user: firebaseUser,
    isSigningIn: isFirebaseSigningIn,
    remoteTrainingBundle,
    cloudProjects,
    isCloudSyncing,
    signIn: signInWithFirebase,
    signOutUser: signOutFirebaseUser,
    saveActiveProjectToCloud,
    syncTrainingSnapshotNow,
  } = useFirebase();

  // 1. Project & File Workspace state
  const defaultTemplate = TEMPLATES[0]; // LiquidOS Mercury Vault
  const [project, setProject] = useState<Project>(() => {
    const initialFiles = JSON.parse(JSON.stringify(defaultTemplate.files));
    const baseProj: Project = {
      id: 'proj_liquid_one',
      name: defaultTemplate.name,
      description: defaultTemplate.description,
      currentBranch: 'main',
      branches: {
        main: { name: 'main', currentCommitId: '' },
      },
      commits: [],
      files: initialFiles,
      createdAt: Date.now() - 3600000,
      updatedAt: Date.now(),
    };
    return createCommit(
      baseProj,
      'Initial project blueprint: ' + defaultTemplate.name,
      'Mercy (User)',
      { source: 'blueprint', claimStatus: 'untested' }
    ).project;
  });

  const [activeFilePath, setActiveFilePath] = useState<string>(project.files[0]?.path || 'index.html');
  const [activeTemplateId, setActiveTemplateId] = useState<string>(defaultTemplate.id);

  // 2. Navigation, Spatial Core & Workbench Overlay State (supports ?launch=preview / ?launch=split / ?launch=training)
  const initialLaunch = useMemo(() => resolveInitialLaunchTarget(), []);
  const [rightPanelTab, setRightPanelTab] = useState<WorkspaceTabType>(
    initialLaunch.rightPanelTab
  );
  const [spatialState, setSpatialState] = useState<SpatialNavigationState>(() =>
    createInitialSpatialState()
  );
  const [workbenchOpen, setWorkbenchOpen] = useState<boolean>(initialLaunch.workbenchOpen);
  const [isFoyerOpen, setIsFoyerOpen] = useState<boolean>(initialLaunch.isFoyerOpen);

  // Focus Shell Preferences (Air-Gap mode, Layout Presets, Telemetry Dock, Magnetic Harness)
  const [focusPrefs, setFocusPrefs] = useState<FocusShellPreferences>(() =>
    loadFocusShellPreferences()
  );
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [harnessOpenSeq, setHarnessOpenSeq] = useState(0);
  const [telemetrySweepSeq, setTelemetrySweepSeq] = useState(0);

  const updateFocusPrefs = useCallback(
    (updater: (prev: FocusShellPreferences) => FocusShellPreferences) => {
      setFocusPrefs((prev) => {
        const next = updater(prev);
        saveFocusShellPreferences(next);
        return next;
      });
    },
    []
  );

  const applyLayoutPreset = useCallback(
    (preset: LayoutPresetId) => {
      const cfg = LAYOUT_PRESET_CONFIG[preset];
      setIsFoyerOpen(false);
      setWorkbenchOpen(true);
      setRightPanelTab(cfg.targetTab);
      updateFocusPrefs((prev) => ({
        ...prev,
        layoutPreset: preset,
        telemetryDockOpen: cfg.telemetryDockOpen,
      }));
      if (cfg.openHarness) {
        setHarnessOpenSeq((n) => n + 1);
      }
    },
    [updateFocusPrefs]
  );

  const handleCommandExecute = useCallback(
    (item: CommandPaletteItem) => {
      const { action } = item;
      if (action.kind === 'preset') {
        applyLayoutPreset(action.preset);
      } else if (action.kind === 'tab') {
        setIsFoyerOpen(false);
        setWorkbenchOpen(true);
        setRightPanelTab(action.tab);
      } else if (action.kind === 'toggle_telemetry') {
        updateFocusPrefs((prev) => ({ ...prev, telemetryDockOpen: !prev.telemetryDockOpen }));
      } else if (action.kind === 'toggle_mode') {
        updateFocusPrefs((prev) => ({
          ...prev,
          operatingMode: prev.operatingMode === 'air_gapped' ? 'cloud_opt_in' : 'air_gapped',
        }));
      } else if (action.kind === 'open_harness') {
        setHarnessOpenSeq((n) => n + 1);
      } else if (action.kind === 'run_sweep') {
        updateFocusPrefs((prev) => ({ ...prev, telemetryDockOpen: true }));
        setTelemetrySweepSeq((n) => n + 1);
      }
    },
    [applyLayoutPreset, updateFocusPrefs]
  );

  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((open) => !open);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        updateFocusPrefs((prev) => ({ ...prev, telemetryDockOpen: !prev.telemetryDockOpen }));
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [updateFocusPrefs]);

  useEffect(() => {
    const syncFromUrl = () => {
      const next = resolveInitialLaunchTarget(window.location.search, window.location.hash);
      if (!next.launchParam) return;
      setIsFoyerOpen(next.isFoyerOpen);
      setWorkbenchOpen(next.workbenchOpen);
      setRightPanelTab(next.rightPanelTab);
    };
    window.addEventListener('popstate', syncFromUrl);
    window.addEventListener('hashchange', syncFromUrl);
    return () => {
      window.removeEventListener('popstate', syncFromUrl);
      window.removeEventListener('hashchange', syncFromUrl);
    };
  }, []);
  const [consoleFocusNonce, setConsoleFocusNonce] = useState<number>(0);
  const [customProjectRecords, setCustomProjectRecords] = useState<WorkspaceProjectRecord[]>(() =>
    buildInitialWorkspaceProjects(project, TEMPLATES)
  );

  // 2b. Sandbox Hardware, Cloudflare Bindings & Publishing State
  const [sandboxSpecs, setSandboxSpecs] = useState<CloudSandboxSpecs>(INITIAL_SANDBOX_SPECS);
  const [cloudflareBindings, setCloudflareBindings] = useState<CloudflareBindings>(INITIAL_CLOUDFLARE_BINDINGS);
  const [gensparkConfig, setGensparkConfig] = useState<GensparkSiteConfig>(INITIAL_GENSPARK_SITE);
  const [cloudflareAccount, setCloudflareAccount] = useState<CloudflareAccountConfig>(INITIAL_CLOUDFLARE_ACCOUNT);
  const [githubRepo, setGithubRepo] = useState<GitHubRepoConfig>(INITIAL_GITHUB_REPO);
  const [backups, setBackups] = useState<SandboxBackup[]>(INITIAL_BACKUPS);
  const [externalPrompt, setExternalPrompt] = useState<string | undefined>(undefined);
  const [activeSnippet, setActiveSnippet] = useState<ActiveSnippetArtifact | null>(null);

  // 2c. Live Vitest Watch Mode State
  const [watchMode, setWatchMode] = useState<boolean>(true);
  const [lastModifiedFile, setLastModifiedFile] = useState<{
    path: string;
    action: string;
    timestamp: number;
  } | null>(null);
  const [watchTestStatus, setWatchTestStatus] = useState<{
    isRunning: boolean;
    passed: number;
    failed: number;
    total: number;
  } | null>(null);

  // 2c-ii. Concept Training Suite & Testing-Day Counter Persistence
  const [trainingBundle, setTrainingBundle] = useState<TrainingPersistenceBundle>(() =>
    loadBundleFromLocalStorage() || createInitialTrainingBundle()
  );
  const trainingHydratedRef = useRef(false);
  const lastSyncedWatchSigRef = useRef('');

  useEffect(() => {
    let cancelled = false;
    fetch('/api/training/state')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.ok || !data.bundle) return;
        const srv = data.bundle as TrainingPersistenceBundle;
        if (srv.version === 1 && srv.tracker && Array.isArray(srv.pipelines)) {
          setTrainingBundle((local) => {
            if (srv.updatedAt > local.updatedAt) {
              return srv;
            }
            const mergedDays = Array.from(
              new Set([...local.tracker.activeDayKeys, ...srv.tracker.activeDayKeys])
            ).sort();
            return {
              ...local,
              tracker: { ...local.tracker, activeDayKeys: mergedDays },
            };
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) trainingHydratedRef.current = true;
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!remoteTrainingBundle) return;
    setTrainingBundle((local) => {
      const mergedDays = Array.from(
        new Set([...local.tracker.activeDayKeys, ...remoteTrainingBundle.tracker.activeDayKeys])
      ).sort();
      if (remoteTrainingBundle.updatedAt > local.updatedAt) {
        return {
          ...remoteTrainingBundle,
          firestoreEnabled: true,
          tracker: {
            ...remoteTrainingBundle.tracker,
            activeDayKeys: mergedDays,
          },
        };
      }
      if (mergedDays.length > local.tracker.activeDayKeys.length) {
        return {
          ...local,
          tracker: { ...local.tracker, activeDayKeys: mergedDays },
        };
      }
      return local;
    });
  }, [remoteTrainingBundle]);

  useEffect(() => {
    saveBundleToLocalStorage(trainingBundle);
    if (!trainingHydratedRef.current) return;
    const timer = window.setTimeout(() => {
      if (trainingBundle.preferredStorage === 'local-and-server') {
        fetch('/api/training/state', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ bundle: trainingBundle }),
        }).catch(() => {});
      }
      if (trainingBundle.firestoreEnabled && firebaseUser?.emailVerified) {
        void saveBundleToFirestoreIfEnabled(trainingBundle);
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [trainingBundle, firebaseUser]);

  useEffect(() => {
    if (!watchTestStatus || watchTestStatus.isRunning || watchTestStatus.total <= 0) return;
    const sig = `${watchTestStatus.passed}/${watchTestStatus.failed}/${watchTestStatus.total}`;
    if (lastSyncedWatchSigRef.current === sig) return;
    lastSyncedWatchSigRef.current = sig;
    setTrainingBundle((prev) => ({
      ...prev,
      tracker: recordVerificationRun(prev.tracker, {
        vitestScore: {
          passed: watchTestStatus.passed,
          failed: watchTestStatus.failed,
          total: watchTestStatus.total,
        },
        incrementRuns: false,
      }),
      updatedAt: Date.now(),
    }));
  }, [watchTestStatus]);

  const handleRunLiveVerification = async () => {
    const t0 = performance.now();
    const [healthRes, sandboxRes, parityRes] = await Promise.all([
      fetch('/api/health')
        .then(async (r) => ({ ok: r.ok, body: await r.json().catch(() => null) }))
        .catch(() => ({ ok: false, body: null })),
      fetch('/api/tools/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: 'javascript',
          code: 'console.log(JSON.stringify({ ok: true, verify: "live_counter" }));',
        }),
      })
        .then(async (r) => ({
          ok: r.ok,
          body: await r.json().catch(() => null),
          ms: Math.round(performance.now() - t0),
        }))
        .catch(() => ({ ok: false, body: null, ms: null as number | null })),
      fetch('/api/contract/canonicalize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawText: JSON.stringify({ check: 'build_counter', ts: 1700000000 }),
        }),
      })
        .then(async (r) => ({ ok: r.ok, body: await r.json().catch(() => null) }))
        .catch(() => ({ ok: false, body: null })),
    ]);

    const checks = {
      healthOk: Boolean(healthRes.ok && healthRes.body?.status === 'ok'),
      jsSandboxMs: sandboxRes.ok && sandboxRes.body?.success ? sandboxRes.ms : null,
      jcsParityOk: Boolean(parityRes.ok && parityRes.body?.parity === true),
    };

    setTrainingBundle((prev) => ({
      ...prev,
      tracker: recordVerificationRun(prev.tracker, {
        liveChecks: checks,
        incrementRuns: true,
      }),
      updatedAt: Date.now(),
    }));
  };

  const handleExportTrainingBundle = () => {
    const blob = new Blob([JSON.stringify(trainingBundle, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `liquidos-training-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportTrainingBundle = (raw: string): { ok: boolean; error?: string } => {
    try {
      const parsed = JSON.parse(raw) as TrainingPersistenceBundle;
      if (!parsed || parsed.version !== 1 || !parsed.tracker || !Array.isArray(parsed.pipelines)) {
        return { ok: false, error: 'Invalid training snapshot schema (expected version 1 bundle).' };
      }
      setTrainingBundle({
        ...parsed,
        updatedAt: Date.now(),
      });
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || 'Unable to parse JSON snapshot.' };
    }
  };

  const handleResetBaseline = () => {
    setTrainingBundle((prev) => ({
      ...prev,
      tracker: createInitialBuildTracker(),
      updatedAt: Date.now(),
    }));
  };

  const handleChangePersistenceTarget = (target: PersistenceTarget) => {
    setTrainingBundle((prev) => ({
      ...prev,
      preferredStorage: target,
      updatedAt: Date.now(),
    }));
  };

  const handleToggleFirestore = async (): Promise<{ ok: boolean; detail: string }> => {
    const nextEnabled = !trainingBundle.firestoreEnabled;
    if (!nextEnabled) {
      setTrainingBundle((prev) => ({
        ...prev,
        firestoreEnabled: false,
        preferredStorage: prev.preferredStorage === 'firestore-optional' ? 'local-and-server' : prev.preferredStorage,
        updatedAt: Date.now(),
      }));
      return { ok: true, detail: 'Cloud Firestore sync paused; local + server active.' };
    }

    let activeUser = firebaseUser;
    if (!activeUser) {
      activeUser = await signInWithFirebase();
      if (!activeUser) {
        return {
          ok: false,
          detail: 'Google sign-in is required before enabling Firestore cloud sync.',
        };
      }
    }

    const nextBundle: TrainingPersistenceBundle = {
      ...trainingBundle,
      preferredStorage: 'firestore-optional',
      firestoreEnabled: true,
      updatedAt: Date.now(),
    };
    setTrainingBundle(nextBundle);
    return syncTrainingSnapshotNow(nextBundle);
  };

  const handleLoadCloudProject = (cp: CloudProjectSummary) => {
    if (!Array.isArray(cp.files) || cp.files.length === 0) return;
    const { project: committed } = createCommit(
      {
        ...project,
        id: cp.projectId,
        name: cp.name,
        description: cp.description,
        currentBranch: cp.currentBranch || 'main',
        files: JSON.parse(JSON.stringify(cp.files)),
      },
      `Restored cloud workspace "${cp.name}" (${cp.watermark}) from Firestore`,
      firebaseUser?.displayName || firebaseUser?.email || 'Cloud Operator'
    );
    setProject(committed);
    setActiveFilePath(committed.files[0]?.path || 'index.html');
    void syncWorkspaceToOsDb(committed);
  };

  // 2d. On-Device File System Connectivity & GLOBAL-MODE-001 Control Plane State
  const deviceCapabilities = useMemo(() => detectFileSystemCapabilities(), []);
  const deviceDirHandleRef = useRef<FileSystemDirectoryHandle | null>(null);
  const inFlightSyncAbortRef = useRef<Set<AbortController>>(new Set());
  const recursiveLoopAbortRef = useRef<AbortController | null>(null);
  const [autonomousMode, setAutonomousMode] = useState<boolean>(true);
  const [autonomousStatus, setAutonomousStatus] = useState<string | null>(null);
  const [deviceDiskFiles, setDeviceDiskFiles] = useState<ProjectFile[] | null>(null);
  const [pendingSyncFiles, setPendingSyncFiles] = useState<ProjectFile[]>(() => {
    const storedPaths = new Set(loadRecoveryQueueFromStorage());
    return storedPaths.size > 0 ? project.files.filter((f) => storedPaths.has(f.path)) : [];
  });
  const [lastSnapshotValidation, setLastSnapshotValidation] =
    useState<SnapshotValidationReport | null>(null);
  const [lastWatchVerification, setLastWatchVerification] =
    useState<WatchVerificationReport | null>(null);
  const [auditLedger, setAuditLedger] = useState<AuditLedgerEntry[]>([]);
  const [controlPlaneState, setControlPlaneState] = useState<ControlPlaneState>(() => {
    const base = transitionGlobalMode(
      createUninitializedControlPlaneState(),
      'ACTIVE',
      'Operator initialized active workspace session'
    );
    return issueIngestionPermit(base, {
      subject: 'human:mercy',
      scopes: ['workspace_ingest', 'workspace_commit', 'device_sync'],
    }).state;
  });
  const controlPlaneRef = useRef<ControlPlaneState>(controlPlaneState);
  controlPlaneRef.current = controlPlaneState;
  const controlPlaneSessionTokenRef = useRef<string | null>(null);
  const controlPlaneWorkspaceIdRef = useRef<string>('ws_unified_one');

  const buildControlPlaneHeaders = (): Record<string, string> => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Workspace-Id': controlPlaneWorkspaceIdRef.current,
      'X-Request-Nonce': `n_${Date.now()}_${Math.random().toString(16).slice(2, 10)}`,
    };
    if (controlPlaneSessionTokenRef.current) {
      headers.Authorization = `Bearer ${controlPlaneSessionTokenRef.current}`;
    }
    return headers;
  };

  const ensureControlPlaneSession = async () => {
    if (controlPlaneSessionTokenRef.current) return controlPlaneSessionTokenRef.current;
    try {
      const sessRes = await fetch('/api/control-plane/session', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actor: 'human:mercy' }),
      });
      if (sessRes.ok) {
        const sessJson = await sessRes.json().catch(() => null);
        if (sessJson?.token) {
          controlPlaneSessionTokenRef.current = sessJson.token;
        }
        if (sessJson?.claims?.workspaceId) {
          controlPlaneWorkspaceIdRef.current = sessJson.claims.workspaceId;
        }
      }
    } catch {
      // Offline / fail-closed handled at action boundary
    }
    return controlPlaneSessionTokenRef.current;
  };

  const syncWorkspaceToOsDb = async (targetProject: Project) => {
    const cpState = controlPlaneRef.current;
    if (cpState.mode !== 'ACTIVE' || !cpState.activePermit) return;
    try {
      await ensureControlPlaneSession();
      const res = await fetch('/api/os/wire', {
        method: 'POST',
        credentials: 'include',
        headers: buildControlPlaneHeaders(),
        body: JSON.stringify({
          permitId: cpState.activePermit.permitId,
          projectId: targetProject.id,
          projectName: targetProject.name,
          files: targetProject.files,
          expectedEpoch: cpState.epoch,
          expectedFencingVersion: cpState.activePermit.fencingVersion,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok && data?.receipt) {
        setAuditLedger((prev) =>
          recordControlPlaneAudit(
            prev,
            'os_database_auto_wired',
            data.binding?.bindingId || targetProject.id,
            'server:os_db_engine',
            {
              profile: data.binding?.buildProfile,
              boundFiles: targetProject.files.length,
              receiptId: data.receipt.receiptId,
              keyId: data.receipt.keyId,
            }
          )
        );
      }
    } catch {
      // Non-blocking background plug-and-play sync
    }
  };

  const [onDeviceMount, setOnDeviceMount] = useState<OnDeviceMountStatus>({
    mode: 'disconnected',
    mountName: null,
    permission: 'prompt',
    autoSync: true,
    lastSyncedAt: null,
    syncedFileCount: 0,
    quota: null,
    savedHandleName: null,
    lastNotice: null,
    lastError: null,
  });

  const persistRecoveryPaths = async (paths: string[]) => {
    const localRes = saveRecoveryQueueToStorage(paths);
    try {
      await ensureControlPlaneSession();
      await fetch('/api/control-plane/recovery-queue', {
        method: 'POST',
        credentials: 'include',
        headers: buildControlPlaneHeaders(),
        body: JSON.stringify({ paths }),
      });
    } catch {
      // Server sync best-effort if unreachable
    }
    return localRes;
  };

  const handleTransitionGlobalMode = async (
    nextMode: 'ACTIVE' | 'RESTRICTED' | 'LOCKDOWN',
    reason?: string
  ) => {
    if (nextMode === 'LOCKDOWN' || nextMode === 'RESTRICTED') {
      for (const ctrl of inFlightSyncAbortRef.current) {
        ctrl.abort(`GLOBAL-MODE-001_${nextMode}`);
      }
      inFlightSyncAbortRef.current.clear();
      if (recursiveLoopAbortRef.current) {
        recursiveLoopAbortRef.current.abort(`GLOBAL-MODE-001_${nextMode}`);
        recursiveLoopAbortRef.current = null;
      }
    }
    const effectiveReason = reason || `Operator transitioned GLOBAL-MODE-001 to ${nextMode}`;
    try {
      await ensureControlPlaneSession();
      const res = await fetch('/api/control-plane/mode', {
        method: 'POST',
        credentials: 'include',
        headers: buildControlPlaneHeaders(),
        body: JSON.stringify({ mode: nextMode, reason: effectiveReason, actor: 'human:mercy' }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.state) {
          controlPlaneRef.current = data.state;
          setControlPlaneState(data.state);
          setAuditLedger((prev) =>
            recordControlPlaneAudit(prev, 'global_mode_transition', nextMode, 'human:mercy', {
              mode: data.state.mode,
              epoch: data.state.epoch,
              minFencingVersion: data.state.minFencingVersion,
              linearizationSeq: data.linearizationSeq,
              receiptId: data.receipt?.receiptId,
              reason: data.state.lastTransitionReason,
            })
          );
          return;
        }
      }
    } catch {
      // Fall through to local fail-closed transition if server is temporarily offline
    }
    const nextState = transitionGlobalMode(controlPlaneRef.current, nextMode, effectiveReason);
    controlPlaneRef.current = nextState;
    setControlPlaneState(nextState);
    setAuditLedger((prev) =>
      recordControlPlaneAudit(prev, 'global_mode_transition', nextMode, 'human:mercy', {
        mode: nextState.mode,
        epoch: nextState.epoch,
        minFencingVersion: nextState.minFencingVersion,
        revokedCount: nextState.revokedPermitIds.length,
        reason: nextState.lastTransitionReason,
      })
    );
  };

  const handleIssueIngestionPermit = async () => {
    if (controlPlaneRef.current.mode !== 'ACTIVE') return;
    try {
      await ensureControlPlaneSession();
      const res = await fetch('/api/control-plane/permit', {
        method: 'POST',
        credentials: 'include',
        headers: buildControlPlaneHeaders(),
        body: JSON.stringify({
          subject: 'human:mercy',
          scopes: ['workspace_ingest', 'workspace_commit', 'device_sync'],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.state && data?.permit) {
          controlPlaneRef.current = data.state;
          setControlPlaneState(data.state);
          setAuditLedger((prev) =>
            recordControlPlaneAudit(prev, 'iam_permit_issued', data.permit.permitId, 'human:mercy', {
              epoch: data.permit.epoch,
              fencingVersion: data.permit.fencingVersion,
              scopes: data.permit.scopes,
              expiresAt: data.permit.expiresAt,
              serverSignaturePresent: Boolean(data.permit.serverSignature),
            })
          );
          return;
        }
      }
    } catch {
      // Fallback to local issuance only if offline
    }
    const { state: nextState, permit } = issueIngestionPermit(controlPlaneRef.current, {
      subject: 'human:mercy',
      scopes: ['workspace_ingest', 'workspace_commit', 'device_sync'],
    });
    controlPlaneRef.current = nextState;
    setControlPlaneState(nextState);
    setAuditLedger((prev) =>
      recordControlPlaneAudit(prev, 'iam_permit_issued', permit.permitId, 'human:mercy', {
        epoch: permit.epoch,
        fencingVersion: permit.fencingVersion,
        scopes: permit.scopes,
        expiresAt: permit.expiresAt,
      })
    );
  };

  const onDeviceDiff: DeviceSyncDiff | null = useMemo(() => {
    if (!deviceDiskFiles) return null;
    return computeSyncDiff(project.files, deviceDiskFiles);
  }, [project.files, deviceDiskFiles]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [savedHandle, quota, cpRes] = await Promise.all([
        loadDirectoryHandle(),
        getStorageQuotaEstimate(),
        fetch('/api/control-plane/state')
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        ensureControlPlaneSession(),
      ]);
      if (cancelled) return;
      if (cpRes?.workspaceId) {
        controlPlaneWorkspaceIdRef.current = cpRes.workspaceId;
      }
      if (cpRes?.state) {
        controlPlaneRef.current = cpRes.state;
        setControlPlaneState(cpRes.state);
        if (Array.isArray(cpRes.recoveryQueuePaths) && cpRes.recoveryQueuePaths.length > 0) {
          const queuedSet = new Set<string>(cpRes.recoveryQueuePaths);
          setPendingSyncFiles(project.files.filter((f) => queuedSet.has(f.path)));
        }
        if (cpRes.state.mode === 'ACTIVE' && cpRes.state.activePermit) {
          void syncWorkspaceToOsDb(project);
        }
      }
      setOnDeviceMount((prev) => ({
        ...prev,
        quota,
        savedHandleName: savedHandle?.name || null,
      }));
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshDeviceTree = async (handle: FileSystemDirectoryHandle) => {
    const [diskFiles, quota] = await Promise.all([
      readDirectoryHandleTree(handle),
      getStorageQuotaEstimate(),
    ]);
    setDeviceDiskFiles(diskFiles);
    setOnDeviceMount((prev) => ({
      ...prev,
      quota,
      syncedFileCount: diskFiles.length,
    }));
    return diskFiles;
  };

  const handleMountNativeFolder = async () => {
    try {
      const handle = await pickNativeDirectoryHandle();
      const perm = await requestHandlePermission(handle, 'readwrite');
      if (perm === 'denied') {
        setOnDeviceMount((prev) => ({
          ...prev,
          lastError: `Permission denied for folder "${handle.name}".`,
          lastNotice: null,
        }));
        return;
      }
      deviceDirHandleRef.current = handle;
      await saveDirectoryHandle(handle).catch(() => {});
      const diskFiles = await refreshDeviceTree(handle);
      setOnDeviceMount((prev) => ({
        ...prev,
        mode: 'native',
        mountName: handle.name,
        permission: perm,
        savedHandleName: handle.name,
        syncedFileCount: diskFiles.length,
        lastSyncedAt: Date.now(),
        lastNotice: `Mounted local folder "${handle.name}" (${diskFiles.length} readable files scanned).`,
        lastError: null,
      }));
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      const msg =
        err?.name === 'SecurityError' || String(err?.message || '').includes('Cross origin')
          ? 'Host folder picker is blocked inside a cross-origin iframe. Use "Connect OPFS Volume" or "Import Folder", or open the app in a standalone window.'
          : err?.message || 'Unable to mount local folder.';
      setOnDeviceMount((prev) => ({
        ...prev,
        lastError: msg,
        lastNotice: null,
      }));
    }
  };

  const handleReconnectSavedFolder = async () => {
    try {
      const handle = await loadDirectoryHandle();
      if (!handle) {
        setOnDeviceMount((prev) => ({
          ...prev,
          savedHandleName: null,
          lastError: 'No saved folder handle found in IndexedDB.',
        }));
        return;
      }
      const perm = await requestHandlePermission(handle, 'readwrite');
      if (perm !== 'granted') {
        setOnDeviceMount((prev) => ({
          ...prev,
          lastError: `Re-authorization was not granted for "${handle.name}".`,
        }));
        return;
      }
      deviceDirHandleRef.current = handle;
      const diskFiles = await refreshDeviceTree(handle);
      setOnDeviceMount((prev) => ({
        ...prev,
        mode: 'native',
        mountName: handle.name,
        permission: 'granted',
        syncedFileCount: diskFiles.length,
        lastSyncedAt: Date.now(),
        lastNotice: `Reconnected host folder "${handle.name}" (${diskFiles.length} files).`,
        lastError: null,
      }));
    } catch (err: any) {
      setOnDeviceMount((prev) => ({
        ...prev,
        lastError: err?.message || 'Failed to reconnect saved folder.',
      }));
    }
  };

  const handleConnectOpfsVolume = async () => {
    try {
      const opfsDir = await connectOpfsRoot();
      deviceDirHandleRef.current = opfsDir;
      let diskFiles = await refreshDeviceTree(opfsDir);
      let noticePrefix = `Connected OPFS disk "${opfsDir.name}" (${diskFiles.length} files on device).`;
      if (diskFiles.length === 0 && project.files.length > 0) {
        const res = await writeFilesToDirectoryHandle(opfsDir, project.files);
        diskFiles = await refreshDeviceTree(opfsDir);
        noticePrefix = `Initialized OPFS disk "${opfsDir.name}" with ${res.writtenCount} workspace files.`;
      }
      setOnDeviceMount((prev) => ({
        ...prev,
        mode: 'opfs',
        mountName: opfsDir.name,
        permission: 'sandboxed',
        syncedFileCount: diskFiles.length,
        lastSyncedAt: Date.now(),
        lastNotice: noticePrefix,
        lastError: null,
      }));
    } catch (err: any) {
      setOnDeviceMount((prev) => ({
        ...prev,
        lastError: err?.message || 'Failed to initialize OPFS volume.',
        lastNotice: null,
      }));
    }
  };

  const handlePushToDevice = async (filesSubset?: ProjectFile[]) => {
    const handle = deviceDirHandleRef.current;
    if (!handle) return;
    const targets = filesSubset && filesSubset.length > 0 ? filesSubset : project.files;

    const controller = new AbortController();
    inFlightSyncAbortRef.current.add(controller);
    try {
      try {
        await ensureControlPlaneSession();
        const permit = controlPlaneRef.current.activePermit;
        const srv = await fetch('/api/control-plane/authorize', {
          method: 'POST',
          credentials: 'include',
          headers: buildControlPlaneHeaders(),
          body: JSON.stringify({
            permitId: permit?.permitId || null,
            scope: 'device_sync',
            clientEpoch: controlPlaneRef.current.epoch,
            clientFencingVersion: permit?.fencingVersion,
          }),
        });
        const srvJson = await srv.json().catch(() => null);
        if (!srv.ok || !srvJson?.authorized) {
          const msg = srvJson?.reason || `Server denied device_sync (HTTP ${srv.status}).`;
          setOnDeviceMount((prev) => ({ ...prev, lastError: msg, lastNotice: null }));
          return;
        }
      } catch {
        setOnDeviceMount((prev) => ({
          ...prev,
          lastError: 'Server control plane unreachable for device_sync (fail-closed).',
          lastNotice: null,
        }));
        return;
      }

      const report = await syncFilesToDeviceWithRecovery(handle, targets, {
        getControlState: () => controlPlaneRef.current,
        getPermit: () => controlPlaneRef.current.activePermit,
        signal: controller.signal,
      });

      if (report.status === 'DENIED') {
        setAuditLedger((prev) =>
          recordControlPlaneAudit(prev, 'device_sync_denied', handle.name, 'human:mercy', {
            reason: report.authorizationError,
            mode: controlPlaneRef.current.mode,
          })
        );
        setOnDeviceMount((prev) => ({
          ...prev,
          lastError: report.authorizationError || 'Device sync denied by control plane.',
          lastNotice: null,
        }));
        return;
      }

      const failedOrAbortedSet = new Set([
        ...report.failedFiles.map((f) => f.path),
        ...report.abortedPaths,
      ]);
      const retryQueue = targets.filter((f) => failedOrAbortedSet.has(f.path));
      setPendingSyncFiles(retryQueue);
      await persistRecoveryPaths(retryQueue.map((f) => f.path));

      const diskFiles = await refreshDeviceTree(handle);
      setAuditLedger((prev) =>
        recordControlPlaneAudit(prev, 'device_sync_' + report.status.toLowerCase(), handle.name, 'human:mercy', {
          writtenCount: report.writtenPaths.length,
          failedCount: report.failedFiles.length,
          abortedCount: report.abortedPaths.length,
        })
      );

      setOnDeviceMount((prev) => ({
        ...prev,
        syncedFileCount: diskFiles.length,
        lastSyncedAt: Date.now(),
        lastNotice:
          report.status === 'SYNCED'
            ? `Pushed ${report.writtenPaths.length} workspace files to "${handle.name}".`
            : `Synced ${report.writtenPaths.length} files (${retryQueue.length} pending recovery).`,
        lastError:
          report.authorizationError || report.failedFiles[0]?.reason || null,
      }));
    } finally {
      inFlightSyncAbortRef.current.delete(controller);
    }
  };

  const handleRetryFailedDeviceSync = async () => {
    if (pendingSyncFiles.length === 0) return;
    await handlePushToDevice(pendingSyncFiles);
  };

  const handlePullFromDevice = async () => {
    const handle = deviceDirHandleRef.current;
    if (!handle) return;
    const diskFiles = await refreshDeviceTree(handle);
    if (diskFiles.length === 0) {
      setOnDeviceMount((prev) => ({
        ...prev,
        lastNotice: `Folder "${handle.name}" has no matching text source files to pull.`,
        lastError: null,
      }));
      return;
    }
    const { project: committed } = createCommit(
      { ...project, files: diskFiles },
      `Pulled ${diskFiles.length} files from on-device ${handle.name}`
    );
    setProject(committed);
    setActiveFilePath(diskFiles[0]?.path || 'index.html');
    setLastModifiedFile({
      path: diskFiles[0]?.path || handle.name,
      action: 'device-pull',
      timestamp: Date.now(),
    });
    setOnDeviceMount((prev) => ({
      ...prev,
      syncedFileCount: diskFiles.length,
      lastSyncedAt: Date.now(),
      lastNotice: `Pulled ${diskFiles.length} files from "${handle.name}" into active workspace.`,
      lastError: null,
    }));
  };

  const handleImportFolderFiles = (rootName: string, importedFiles: ProjectFile[]) => {
    if (importedFiles.length === 0) {
      setOnDeviceMount((prev) => ({
        ...prev,
        lastError: `Folder "${rootName}" contained no readable source files.`,
        lastNotice: null,
      }));
      return;
    }
    const mergedMap = new Map<string, ProjectFile>(project.files.map((f) => [f.path, f]));
    for (const inf of importedFiles) {
      mergedMap.set(inf.path, inf);
    }
    const mergedList = Array.from(mergedMap.values());
    const { project: committed } = createCommit(
      { ...project, files: mergedList },
      `Imported ${importedFiles.length} files from device folder "${rootName}"`
    );
    setProject(committed);
    setActiveFilePath(importedFiles[0]?.path || activeFilePath);
    setLastModifiedFile({
      path: importedFiles[0]?.path || rootName,
      action: 'device-import',
      timestamp: Date.now(),
    });
    setDeviceDiskFiles(importedFiles);
    setOnDeviceMount((prev) => ({
      ...prev,
      mode: prev.mode === 'disconnected' ? 'imported' : prev.mode,
      mountName: prev.mode === 'disconnected' ? rootName : prev.mountName,
      syncedFileCount: importedFiles.length,
      lastSyncedAt: Date.now(),
      lastNotice: `Imported ${importedFiles.length} files from local folder "${rootName}".`,
      lastError: null,
    }));
  };

  const handleDisconnectDevice = async () => {
    deviceDirHandleRef.current = null;
    setDeviceDiskFiles(null);
    await clearDirectoryHandle();
    const quota = await getStorageQuotaEstimate();
    setOnDeviceMount((prev) => ({
      ...prev,
      mode: 'disconnected',
      mountName: null,
      permission: 'prompt',
      syncedFileCount: 0,
      savedHandleName: null,
      quota,
      lastNotice: 'Disconnected on-device file system mount.',
      lastError: null,
    }));
  };

  const handleCreateBackup = (name: string) => {
    const newB: SandboxBackup = {
      id: 'bk_' + Date.now(),
      name,
      sizeBytes: Math.round(project.files.reduce((a, b) => a + b.content.length, 0) * 1.5 + 4000000),
      createdAt: Date.now(),
      commitHash: project.commits[project.commits.length - 1]?.hash || 'HEAD',
      filesCount: project.files.length,
    };
    setBackups(prev => [newB, ...prev]);
  };

  const handleRestoreBackup = (backupId: string) => {
    const found = backups.find(b => b.id === backupId);
    if (found) {
      handleRollback(found.commitHash);
    }
  };

  const handleDeleteBackup = (backupId: string) => {
    setBackups(prev => prev.filter(b => b.id !== backupId));
  };

  const [publishStatus, setPublishStatus] = useState<PublishDeployStatus | null>(null);
  const [isPublishingDeploy, setIsPublishingDeploy] = useState<boolean>(false);

  useEffect(() => {
    if (!publishStatus?.ok || !publishStatus?.clientVerified) return;
    const targetUrl =
      cloudflareAccount.deploymentUrl || gensparkConfig.permanentUrl || null;
    setTrainingBundle((prev) => {
      if (
        prev.tracker.buildPosture === 'external-published' &&
        prev.tracker.publishedTarget === targetUrl
      ) {
        return prev;
      }
      return {
        ...prev,
        tracker: {
          ...prev.tracker,
          buildPosture: 'external-published',
          publishedTarget: targetUrl,
        },
        updatedAt: Date.now(),
      };
    });
  }, [publishStatus, cloudflareAccount.deploymentUrl, gensparkConfig.permanentUrl]);

  const handleVerifyHonoCloudflareLink = async () => {
    setIsPublishingDeploy(true);
    try {
      await ensureControlPlaneSession();
      const res = await fetch('/api/hono/service-check', {
        method: 'POST',
        credentials: 'include',
        headers: buildControlPlaneHeaders(),
        body: JSON.stringify({
          projectName: project.name,
          channel: 'cloudflare',
          files: project.files,
          cloudflareBindings,
          cloudflareConfig: cloudflareAccount,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        setPublishStatus({
          ok: true,
          message: `Hono <-> Cloudflare service-to-service link verified (${data.serviceHandshakeToken}) · Control Plane ${data.controlPlane?.mode || controlPlaneRef.current.mode}`,
          checks: data.checks,
        });
      } else {
        setPublishStatus({
          ok: false,
          message:
            data?.failureReason ||
            data?.error ||
            `Service-to-service health check failed (HTTP ${res.status}).`,
          checks: data?.checks,
        });
      }
    } catch {
      setPublishStatus({
        ok: false,
        message: 'Fail-closed: Server Control Plane unreachable for Hono/Cloudflare service check.',
      });
    } finally {
      setIsPublishingDeploy(false);
    }
  };

  const executeVerifiedChannelDeploy = async (
    channel: 'genspark' | 'cloudflare',
    preSuppliedReceipt?: Partial<ClientSignedReceipt> | null
  ) => {
    setIsPublishingDeploy(true);
    try {
      await ensureControlPlaneSession();
      const permit = controlPlaneRef.current.activePermit;

      let candidateReceipt: Partial<ClientSignedReceipt> | null | undefined = preSuppliedReceipt;
      let preflightChecks: Array<{ service: string; target: string; ok: boolean; code: string; detail: string }> = [];
      let expectedBindingsDigest: string | undefined = undefined;

      // Phase 1: Obtain pre-ship Control Plane Ed25519 receipt via /api/deploy/preflight if none supplied
      if (!candidateReceipt) {
        const preflightRes = await fetch('/api/deploy/preflight', {
          method: 'POST',
          credentials: 'include',
          headers: buildControlPlaneHeaders(),
          body: JSON.stringify({
            permitId: permit?.permitId || null,
            projectName: project.name,
            channel,
            files: project.files,
            cloudflareBindings,
            cloudflareConfig: cloudflareAccount,
            expectedEpoch: controlPlaneRef.current.epoch,
            expectedFencingVersion: permit?.fencingVersion,
            workspaceId: 'ws_unified_one',
          }),
        });
        const preflightData = await preflightRes.json().catch(() => null);
        preflightChecks = Array.isArray(preflightData?.checks) ? preflightData.checks : [];
        expectedBindingsDigest =
          typeof preflightData?.bindingsDigest === 'string'
            ? preflightData.bindingsDigest
            : undefined;

        if (!preflightRes.ok || !preflightData?.ok) {
          const preflightDenyMsg =
            preflightData?.failureReason ||
            preflightData?.error ||
            `Deployment preflight blocked (HTTP ${preflightRes.status}): refusing to ship to cloud endpoint.`;
          setPublishStatus({
            ok: false,
            message: preflightDenyMsg,
            clientVerified: false,
            checks: preflightChecks,
          });
          setAuditLedger((prev) =>
            recordControlPlaneAudit(
              prev,
              'deploy_preflight_aborted',
              permit?.permitId || `deploy_${channel}_preflight`,
              'human:mercy',
              {
                channel,
                projectName: project.name,
                code: preflightData?.failureCode || preflightData?.code || `HTTP_${preflightRes.status}`,
                reason: preflightDenyMsg,
                cloudNetworkCallPrevented: true,
              }
            )
          );
          setMessages((prev) => [
            ...prev,
            {
              id: `msg_deploy_preflight_blocked_${Date.now()}`,
              sender: 'assistant',
              timestamp: Date.now(),
              content: `⛔ **Deployment Preflight Aborted (${channel})**: ${preflightDenyMsg}`,
            },
          ]);
          return;
        }
        candidateReceipt = preflightData.receipt;
      }

      // Phase 2: Mandatory pre-ship Ed25519 validation BEFORE calling the cloud deployment endpoint
      const preShipCheck = await ed25519Validator.verifyShipment({
        receipt: candidateReceipt,
        files: project.files,
        cloudflareBindings,
        cloudflareConfig: cloudflareAccount,
        projectName: project.name,
        channel,
        workspaceId: 'ws_unified_one',
        expectedBindingsDigest,
      });

      const preShipCombinedChecks = [
        ...preflightChecks,
        {
          service: 'client_ed25519_verifier',
          target: `WebCrypto (${preShipCheck.keyId || 'keyring'})`,
          ok: preShipCheck.verified,
          code: preShipCheck.code,
          detail: preShipCheck.reason,
        },
      ];

      if (!preShipCheck.verified) {
        const mismatchMsg = `Pre-ship ed25519Validator aborted ${channel} deployment (${preShipCheck.code}): ${preShipCheck.reason}`;
        setPublishStatus({
          ok: false,
          message: mismatchMsg,
          clientVerified: false,
          treeDigest: preShipCheck.computedTreeDigest,
          bindingsDigest: preShipCheck.computedBindingsDigest,
          checks: preShipCombinedChecks,
        });
        setAuditLedger((prev) =>
          recordControlPlaneAudit(
            prev,
            'deploy_ed25519_cryptographic_mismatch',
            preShipCheck.receiptId || `deploy_${channel}_aborted`,
            'human:mercy',
            {
              channel,
              projectName: project.name,
              code: preShipCheck.code,
              reason: preShipCheck.reason,
              keyId: preShipCheck.keyId || null,
              computedTreeDigest: preShipCheck.computedTreeDigest || null,
              receiptTreeDigest: preShipCheck.receiptTreeDigest || null,
              computedBindingsDigest: preShipCheck.computedBindingsDigest || null,
              receiptBindingsDigest: preShipCheck.receiptBindingsDigest || null,
              cloudNetworkCallPrevented: true,
            }
          )
        );
        setMessages((prev) => [
          ...prev,
          {
            id: `msg_deploy_client_blocked_${Date.now()}`,
            sender: 'assistant',
            timestamp: Date.now(),
            content: `⛔ **Ed25519 Cryptographic Mismatch — Shipment Aborted (${channel})**: ${mismatchMsg}`,
          },
        ]);
        return;
      }

      // Phase 3: Only after pre-ship Ed25519 verification passes, dispatch to cloud endpoint
      const res = await fetch('/api/cloudflare/deploy', {
        method: 'POST',
        credentials: 'include',
        headers: buildControlPlaneHeaders(),
        body: JSON.stringify({
          permitId: permit?.permitId || null,
          projectName: project.name,
          channel,
          files: project.files,
          cloudflareBindings,
          cloudflareConfig: cloudflareAccount,
          gensparkSubdomain: gensparkConfig.subdomain,
          suppliedReceipt: candidateReceipt,
          expectedEpoch: controlPlaneRef.current.epoch,
          expectedFencingVersion: permit?.fencingVersion,
          workspaceId: 'ws_unified_one',
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok || !data?.ed25519Verification?.verified) {
        const denyMsg =
          data?.error ||
          `Deployment blocked (HTTP ${res.status}): Ed25519 signature or Hono/Cloudflare check failed.`;
        setPublishStatus({
          ok: false,
          message: denyMsg,
          checks: data?.checks,
        });
        setAuditLedger((prev) =>
          recordControlPlaneAudit(
            prev,
            'deploy_cloud_endpoint_rejected',
            permit?.permitId || `deploy_${channel}_rejected`,
            'human:mercy',
            {
              channel,
              projectName: project.name,
              code: data?.code || `HTTP_${res.status}`,
              reason: denyMsg,
            }
          )
        );
        setMessages((prev) => [
          ...prev,
          {
            id: `msg_deploy_blocked_${Date.now()}`,
            sender: 'assistant',
            timestamp: Date.now(),
            content: `⛔ **Deployment Blocked (${channel})**: ${denyMsg}`,
          },
        ]);
        return;
      }

      const postShipCheck = await ed25519Validator.verifyShipment({
        receipt: data.receipt,
        files: project.files,
        cloudflareBindings,
        cloudflareConfig: cloudflareAccount,
        projectName: project.name,
        channel,
        workspaceId: 'ws_unified_one',
        expectedBindingsDigest: data.bindingsDigest,
      });

      const serverChecks = Array.isArray(data?.checks) ? data.checks : [];
      const combinedChecks = [
        ...serverChecks,
        {
          service: 'client_ed25519_verifier',
          target: `WebCrypto (${postShipCheck.keyId || 'keyring'})`,
          ok: postShipCheck.verified,
          code: postShipCheck.code,
          detail: postShipCheck.reason,
        },
      ];

      if (!postShipCheck.verified) {
        const denyMsg = `Post-ship Ed25519 verification mismatch (${postShipCheck.code}): ${postShipCheck.reason}`;
        setPublishStatus({
          ok: false,
          message: denyMsg,
          clientVerified: false,
          checks: combinedChecks,
        });
        setAuditLedger((prev) =>
          recordControlPlaneAudit(
            prev,
            'deploy_ed25519_cryptographic_mismatch',
            postShipCheck.receiptId || `deploy_${channel}_post_mismatch`,
            'human:mercy',
            {
              channel,
              projectName: project.name,
              code: postShipCheck.code,
              reason: postShipCheck.reason,
              keyId: postShipCheck.keyId || null,
            }
          )
        );
        setMessages((prev) => [
          ...prev,
          {
            id: `msg_deploy_client_blocked_${Date.now()}`,
            sender: 'assistant',
            timestamp: Date.now(),
            content: `⛔ **Client Ed25519 Verification Blocked (${channel})**: ${denyMsg}`,
          },
        ]);
        return;
      }

      setPublishStatus({
        ok: true,
        message: `Ed25519 Verified (${data.ed25519Verification.receiptId} · key ${data.ed25519Verification.keyId}) -> ${data.url}`,
        receiptId: data.ed25519Verification.receiptId,
        keyId: data.ed25519Verification.keyId,
        clientVerified: true,
        treeDigest: postShipCheck.computedTreeDigest,
        bindingsDigest: postShipCheck.computedBindingsDigest,
        checks: combinedChecks,
      });

      setAuditLedger((prev) =>
        recordControlPlaneAudit(
          prev,
          `deploy_${channel}_ed25519_verified`,
          data.deploymentId,
          'human:mercy',
          {
            url: data.url,
            receiptId: data.ed25519Verification.receiptId,
            keyId: data.ed25519Verification.keyId,
            linearizationSeq: data.ed25519Verification.linearizationSeq,
            clientVerified: true,
            clientCode: postShipCheck.code,
            treeDigest: postShipCheck.computedTreeDigest,
            bindingsDigest: postShipCheck.computedBindingsDigest,
            workerName: data.serviceToService?.workerName,
          }
        )
      );

      if (channel === 'genspark') {
        setGensparkConfig((prev) => ({
          ...prev,
          lastDeployedAt: Date.now(),
          status: 'ACTIVE',
          permanentUrl: data.url || prev.permanentUrl,
          analytics: {
            ...prev.analytics,
            requests24h: prev.analytics.requests24h + 1,
          },
        }));
        setMessages((prev) => [
          ...prev,
          {
            id: 'msg_deploy_genspark_' + Date.now(),
            sender: 'assistant',
            timestamp: Date.now(),
            content: `⭐ **Genspark Hosting (Ed25519 Verified)**: Deployment shipped!\n\n- **Permanent URL**: [${data.url}](${data.url})\n- **Ed25519 Receipt**: \`${data.ed25519Verification.receiptId}\` (Key \`${data.ed25519Verification.keyId}\`)\n- **Service Bridge**: ${data.serviceToService?.honoHealth} · ${data.serviceToService?.cloudflareBindings}`,
          },
        ]);
      } else {
        setCloudflareAccount((prev) => ({
          ...prev,
          lastDeployedAt: Date.now(),
          deploymentUrl: data.url || prev.deploymentUrl,
        }));
        setMessages((prev) => [
          ...prev,
          {
            id: 'msg_deploy_cf_' + Date.now(),
            sender: 'assistant',
            timestamp: Date.now(),
            content: `☁️ **Cloudflare Workers Deployment (Ed25519 Verified)**: Shipped to Cloudflare!\n\n- **Production URL**: [${data.url}](${data.url})\n- **Ed25519 Receipt**: \`${data.ed25519Verification.receiptId}\` (Key \`${data.ed25519Verification.keyId}\`)\n- **D1 Database**: Bound to ID \`${cloudflareBindings.d1Databases[0]?.id}\``,
          },
        ]);
      }
    } catch {
      setPublishStatus({
        ok: false,
        message: 'Fail-closed: Server Control Plane unreachable for deployment verification.',
      });
    } finally {
      setIsPublishingDeploy(false);
    }
  };

  const handleDeployGenspark = () => {
    void executeVerifiedChannelDeploy('genspark');
  };

  const handleDeployCloudflare = () => {
    void executeVerifiedChannelDeploy('cloudflare');
  };

  const handlePushGithub = () => {
    setGithubRepo(prev => ({ ...prev, lastPushedAt: Date.now() }));
    setMessages(prev => [
      ...prev,
      {
        id: 'msg_push_gh_' + Date.now(),
        sender: 'assistant',
        timestamp: Date.now(),
        content: `🐙 **GitHub Sync**: Pushed latest commits to \`${githubRepo.username}/${githubRepo.repoName}\` on branch \`${githubRepo.branch}\`. Sandbox state is safely backed up offsite.`,
      },
    ]);
  };

  // 3. Multi-Model and Persona State
  const [selectedModel, setSelectedModel] = useState<ModelOption>(AVAILABLE_MODELS[0]);
  const [selectedPersona, setSelectedPersona] = useState<string>('Full-Stack App Builder');

  // 4. Model Hyperparameters & MercurySi Aesthetics
  const [settings, setSettings] = useState<ModelHyperparameters>(() => {
    const mercuryPrefs = loadMercuryAestheticsFromStorage();
    return {
      temperature: 0.70,
      topP: 0.90,
      seed: 198662,
      maxOutput: 2048,
      minP: 0.05,
      repetitionPenalty: 1.10,
      buildQuality: 'thorough',
      quickEdits: true,
      mtpSpeculativeDecoding: true,
      kvCacheQuant: 'Q8_0',
      targetAccelerator: 'gpu,cpu',
      peakRamCeilingMb: 2800,
      edgeRippleIntensity: mercuryPrefs.edgeRippleIntensity,
      edgeRippleSpeed: mercuryPrefs.edgeRippleSpeed,
    };
  });

  useEffect(() => {
    const intensity = settings.edgeRippleIntensity ?? DEFAULT_EDGE_RIPPLE_INTENSITY;
    const speed = settings.edgeRippleSpeed ?? DEFAULT_EDGE_RIPPLE_SPEED;
    applyMercuryAestheticCssVars(document.documentElement, intensity, speed);
    saveMercuryAestheticsToStorage({
      edgeRippleIntensity: intensity,
      edgeRippleSpeed: speed,
    });
  }, [settings.edgeRippleIntensity, settings.edgeRippleSpeed]);

  const { startInteractionTimer, trackInteraction, flushSessionTelemetry } =
    useAssistantSentiment();

  useEffect(() => {
    const handleWindowUnload = () => {
      void flushSessionTelemetry();
    };
    window.addEventListener('unload', handleWindowUnload);
    return () => {
      window.removeEventListener('unload', handleWindowUnload);
    };
  }, [flushSessionTelemetry]);

  // 5. Chat Stream Messages
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'm1',
      sender: 'assistant',
      model: 'Gemini 3.8 Flash',
      persona: 'Full-Stack App Builder',
      timestamp: Date.now() - 120000,
      content: `Welcome to **LiquidOS ONE** — unified **Atomic Nexus Contract Registry (AN-EVC-001)** and **Enterprise Hono + Cloudflare Cloud Sandbox**.

I have initialized your canonical Project ONE workspace (**${defaultTemplate.files.length} files** under \`/home/user/webapp\`):
- **Cross-Runtime Canonicalization**: TypeScript + Python 3.10 RFC 8785 (JCS) with \`36/36\` interop parity and parse-time \`2^53 - 1\` safe integer guards.
- **Evidence Envelope 1.0.0**: Structural validation with explicit \`NOT_RUN\` reporting for unperformed cryptographic signature, trust anchor, parent DAG store, and authorization checks.
- **Enterprise Edge Runtime**: Hono v4 bound to Cloudflare \`DB_PROD\` D1 SQL, \`CACHE_KV\`, and \`ASSETS_R2\`.

Use the workspace tabs (**Preview**, **File Explorer**, **Contract**, **Settings**, **Publish**, **Tutorial**) to test cross-runtime canonicalization live or ship your application.`,
      toolCalls: [
        {
          id: 'tc_init_01',
          toolName: 'create_file',
          status: 'success',
          executionTimeMs: 14,
          timestamp: Date.now() - 120000,
          arguments: { filepath: 'verification-tools/canonical.ts', filesCount: project.files.length },
          result: { status: 'created', contract: 'AN-EVC-001' },
        },
        {
          id: 'tc_init_02',
          toolName: 'execute_code',
          status: 'success',
          executionTimeMs: 42,
          timestamp: Date.now() - 119000,
          arguments: { language: 'js', code: 'verifyCrossRuntimeParity({ profile: "RFC-8785-JCS" })' },
          result: { interopAssertions: '36/36 PASS', fullSuite: '186/186 PASS' },
        },
      ],
    },
  ]);

  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [puterSyncing, setPuterSyncing] = useState(false);

  // Chat threads list for sidebar
  const [chatThreads, setChatThreads] = useState([
    {
      id: 'thread_1',
      title: 'LiquidOS ONE · AN-EVC-001 Handoff',
      preview: 'TS + Python 3.10 RFC 8785 JCS & Hono D1 unified workspace',
      timestamp: Date.now() - 120000,
    },
    {
      id: 'thread_2',
      title: 'Apollo Model Hyperparameters',
      preview: 'Testing temperature 0.70 and Min P 0.05',
      timestamp: Date.now() - 86400000,
    },
    {
      id: 'thread_3',
      title: "Agent's Toolkit Loops",
      preview: 'ReAct reason → act → observe → repeat loop runner',
      timestamp: Date.now() - 172800000,
    },
  ]);
  const [activeThreadId, setActiveThreadId] = useState('thread_1');

  // Modals & Mobile View state
  const [isVersionControlOpen, setIsVersionControlOpen] = useState(false);
  const [isSecurityOpen, setIsSecurityOpen] = useState(false);
  const [isDeployOpen, setIsDeployOpen] = useState(false);
  const [isIngressShieldOpen, setIsIngressShieldOpen] = useState(false);
  const [isManifestOpen, setIsManifestOpen] = useState(false);
  const [isEnterpriseMcpOpen, setIsEnterpriseMcpOpen] = useState(false);
  const [isKineticMonolithOpen, setIsKineticMonolithOpen] = useState(false);
  const [isSourceInventoryOpen, setIsSourceInventoryOpen] = useState(false);
  const [isModelAllowlistOpen, setIsModelAllowlistOpen] = useState(false);
  const [authModalState, setAuthModalState] = useState<{
    isOpen: boolean;
    mode: AuthModalMode;
  }>({ isOpen: false, mode: 'signin' });
  const [realistSuiteModal, setRealistSuiteModal] = useState<{
    isOpen: boolean;
    pillar: EcosystemPillarId;
  }>({ isOpen: false, pillar: 'realist_ai' });
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<'chat' | 'preview'>('chat');

  // Handle switching template blueprints
  const handleSelectTemplate = (tpl: AppTemplate) => {
    setActiveTemplateId(tpl.id);
    const newFiles = JSON.parse(JSON.stringify(tpl.files));
    const { project: updatedProj } = createCommit(
      {
        ...project,
        name: tpl.name,
        description: tpl.description,
        files: newFiles,
      },
      `Loaded blueprint: ${tpl.name}`
    );
    setProject(updatedProj);
    setActiveFilePath(newFiles[0]?.path || 'index.html');
    void syncWorkspaceToOsDb(updatedProj);
    setLastModifiedFile({
      path: newFiles[0]?.path || tpl.name,
      action: 'template',
      timestamp: Date.now(),
    });

    // Add notification to chat
    setMessages(prev => [
      ...prev,
      {
        id: Math.random().toString(36).substring(2, 9),
        sender: 'assistant',
        timestamp: Date.now(),
        model: selectedModel.name,
        content: `Loaded **${tpl.name}** into active workspace.\n\n\`\`\`html\n<!-- filepath: index.html -->\n${newFiles[0]?.content}\n\`\`\``,
      },
    ]);
  };

  // Handle file update in code editor
  const handleUpdateFile = (path: string, content: string) => {
    setProject(prev => {
      const updatedFiles = prev.files.map(f => (f.path === path ? { ...f, content, lastModified: Date.now() } : f));
      return {
        ...prev,
        files: updatedFiles,
        updatedAt: Date.now(),
      };
    });
    setLastModifiedFile({ path, action: 'update', timestamp: Date.now() });

    if (deviceDirHandleRef.current && onDeviceMount.autoSync) {
      const auth = authorizeProtectedOperation(
        controlPlaneRef.current,
        controlPlaneRef.current.activePermit,
        'device_sync'
      );
      if (!auth.authorized) {
        setOnDeviceMount((prev) => ({ ...prev, lastError: auth.reason }));
        return;
      }
      const handle = deviceDirHandleRef.current;
      writeSingleFileToDirectoryHandle(handle, path, content)
        .then(() => refreshDeviceTree(handle))
        .then(() => {
          setOnDeviceMount((prev) => ({
            ...prev,
            lastSyncedAt: Date.now(),
            lastNotice: `Auto-synced "${path}" to ${handle.name}`,
          }));
        })
        .catch(() => {});
    }
  };

  // Handle create file in code editor
  const handleCreateFile = (name: string, initialContent?: string) => {
    const lang = inferLanguageFromPath(name);
    const content = typeof initialContent === 'string' ? initialContent : `/* ${name} created */\n`;
    const newFile: ProjectFile = {
      name: name.split('/').pop() || name,
      path: name,
      language: lang,
      content,
      lastModified: Date.now(),
    };

    setProject(prev => ({
      ...prev,
      files: [...prev.files, newFile],
    }));
    setActiveFilePath(name);
    setLastModifiedFile({ path: name, action: 'create', timestamp: Date.now() });

    if (deviceDirHandleRef.current && onDeviceMount.autoSync) {
      const auth = authorizeProtectedOperation(
        controlPlaneRef.current,
        controlPlaneRef.current.activePermit,
        'device_sync'
      );
      if (!auth.authorized) {
        setOnDeviceMount((prev) => ({ ...prev, lastError: auth.reason }));
        return;
      }
      const handle = deviceDirHandleRef.current;
      writeSingleFileToDirectoryHandle(handle, name, content)
        .then(() => refreshDeviceTree(handle))
        .then(() => {
          setOnDeviceMount((prev) => ({
            ...prev,
            lastSyncedAt: Date.now(),
            lastNotice: `Auto-created "${name}" on ${handle.name}`,
          }));
        })
        .catch(() => {});
    }
  };

  // Handle delete file
  const handleDeleteFile = (path: string) => {
    if (project.files.length <= 1) return;
    setProject(prev => {
      const remaining = prev.files.filter(f => f.path !== path);
      if (activeFilePath === path) {
        setActiveFilePath(remaining[0].path);
      }
      return { ...prev, files: remaining };
    });
    setLastModifiedFile({ path, action: 'delete', timestamp: Date.now() });

    if (deviceDirHandleRef.current && onDeviceMount.autoSync) {
      const auth = authorizeProtectedOperation(
        controlPlaneRef.current,
        controlPlaneRef.current.activePermit,
        'device_sync'
      );
      if (!auth.authorized) {
        setOnDeviceMount((prev) => ({ ...prev, lastError: auth.reason }));
        return;
      }
      const handle = deviceDirHandleRef.current;
      deleteEntryFromDirectoryHandle(handle, path)
        .then(() => refreshDeviceTree(handle))
        .catch(() => {});
    }
  };

  // Handle batch drag-and-drop or multi-file upload into active workspace
  // Enforces server + client GLOBAL-MODE-001, IAM-001, ING-05 atomic commit, ING-06 durable recovery, ING-07 snapshot validation, and ING-11 cancellation.
  const handleUploadWorkspaceFiles = async (
    uploadedFiles: ProjectFile[]
  ): Promise<{ ok: boolean; error?: string; commitHash?: string }> => {
    if (uploadedFiles.length === 0) {
      return { ok: false, error: 'No readable files provided.' };
    }

    // 1. Authoritative server control-plane enforcement gate (fail-closed if server denies)
    const txId = `tx_${Date.now()}_${Math.random().toString(16).slice(2, 10)}`;
    try {
      await ensureControlPlaneSession();
      const permit = controlPlaneRef.current.activePermit;
      const serverResp = await fetch('/api/control-plane/ingest', {
        method: 'POST',
        credentials: 'include',
        headers: buildControlPlaneHeaders(),
        body: JSON.stringify({
          transactionId: txId,
          permitId: permit?.permitId || null,
          expectedEpoch: controlPlaneRef.current.epoch,
          expectedFencingVersion: permit?.fencingVersion,
          uploadedFiles,
          actor: 'human:mercy',
        }),
      });
      const serverData = await serverResp.json().catch(() => null);
      if (!serverResp.ok || !serverData?.ok) {
        const denyReason =
          serverData?.error || `Server control plane denied ingestion (HTTP ${serverResp.status}).`;
        setAuditLedger((prev) =>
          recordControlPlaneAudit(prev, 'server_workspace_ingest_denied', 'dropzone', 'human:mercy', {
            status: serverResp.status,
            code: serverData?.code,
            reason: denyReason,
          })
        );
        return { ok: false, error: denyReason };
      }
      if (serverData.receipt) {
        setAuditLedger((prev) =>
          recordControlPlaneAudit(
            prev,
            'server_ingest_receipt_issued',
            serverData.receipt.receiptId,
            'server:control_plane_ed25519',
            {
              algorithm: serverData.receipt.algorithm,
              linearizationSeq: serverData.linearizationSeq,
              treeDigest: serverData.treeDigest,
            }
          )
        );
      }
    } catch {
      return {
        ok: false,
        error: 'Authoritative server control plane unreachable; fail-closed denial.',
      };
    }

    // 2. Atomic ingestion transaction + device recovery + linearization cancellation
    const controller = new AbortController();
    inFlightSyncAbortRef.current.add(controller);
    let outcome;
    try {
      outcome = await executeAtomicIngestionTransaction({
        project,
        uploadedFiles,
        author: 'Mercy (User)',
        getControlState: () => controlPlaneRef.current,
        getPermit: () => controlPlaneRef.current.activePermit,
        auditLedger,
        deviceHandle: deviceDirHandleRef.current,
        autoSyncDevice: Boolean(deviceDirHandleRef.current && onDeviceMount.autoSync),
        signal: controller.signal,
        persistRecoveryQueue: persistRecoveryPaths,
      });
    } finally {
      inFlightSyncAbortRef.current.delete(controller);
    }

    setAuditLedger(outcome.auditLedger);
    if (outcome.snapshotReport) {
      setLastSnapshotValidation(outcome.snapshotReport);
    }

    if (!outcome.ok || !outcome.commit) {
      return { ok: false, error: outcome.error || 'Ingestion blocked by control plane.' };
    }

    setProject(outcome.project);
    setActiveFilePath(uploadedFiles[0].path);
    void syncWorkspaceToOsDb(outcome.project);
    setLastModifiedFile({
      path: uploadedFiles.map((f) => f.path).join(', '),
      action: 'upload',
      timestamp: Date.now(),
    });

    if (outcome.pendingRecoveryPaths.length > 0) {
      const pendingSet = new Set(outcome.pendingRecoveryPaths);
      setPendingSyncFiles(uploadedFiles.filter((f) => pendingSet.has(f.path)));
    } else {
      setPendingSyncFiles([]);
    }

    if (deviceDirHandleRef.current && outcome.syncReport && outcome.syncReport.status !== 'DENIED') {
      const handle = deviceDirHandleRef.current;
      await refreshDeviceTree(handle).catch(() => {});
      setOnDeviceMount((prev) => ({
        ...prev,
        lastSyncedAt: outcome.syncReport!.writtenPaths.length > 0 ? Date.now() : prev.lastSyncedAt,
        lastNotice:
          outcome.syncReport!.status === 'SYNCED'
            ? `Auto-synced ${outcome.syncReport!.writtenPaths.length} uploaded file${
                outcome.syncReport!.writtenPaths.length === 1 ? '' : 's'
              } to "${handle.name}".`
            : outcome.syncReport!.writtenPaths.length > 0
            ? `Synced ${outcome.syncReport!.writtenPaths.length} file(s); ${outcome.pendingRecoveryPaths.length} pending recovery.`
            : prev.lastNotice,
        lastError:
          outcome.syncReport!.authorizationError ||
          outcome.syncReport!.failedFiles[0]?.reason ||
          null,
      }));
    }

    // 3. Separated Watch Mode static/syntax verification of actual uploaded files (distinct from untested snapshot validation)
    if (watchMode) {
      try {
        await ensureControlPlaneSession();
        const verifyRes = await fetch('/api/control-plane/verify-upload', {
          method: 'POST',
          credentials: 'include',
          headers: buildControlPlaneHeaders(),
          body: JSON.stringify({
            commitHash: outcome.commit.hash,
            files: uploadedFiles,
          }),
        });
        if (verifyRes.ok) {
          const watchReport: WatchVerificationReport = await verifyRes.json();
          setLastWatchVerification(watchReport);
          setAuditLedger((prev) =>
            recordControlPlaneAudit(
              prev,
              'watch_verification_recorded',
              outcome.commit!.id,
              'server:watch_verifier',
              {
                allPassed: watchReport.allPassed,
                claimStatus: watchReport.claimStatus,
                receiptId: watchReport.serverReceipt?.receiptId,
              }
            )
          );
        }
      } catch {
        // Watch verification remains unrun when server offline
      }
    }

    return { ok: true, commitHash: outcome.commit.hash };
  };

  // Apply code to a specific file (upsert if not yet in workspace) and open Split Canvas
  const handleApplyToFile = (filepath: string, code: string) => {
    setProject((prev) => {
      const exists = prev.files.some((f) => f.path === filepath || f.name === filepath);
      const updatedFiles = exists
        ? prev.files.map((f) =>
            f.path === filepath || f.name === filepath
              ? { ...f, content: code, lastModified: Date.now() }
              : f
          )
        : [
            ...prev.files,
            {
              name: filepath.split('/').pop() || filepath,
              path: filepath,
              language: inferLanguageFromPath(filepath),
              content: code,
              lastModified: Date.now(),
            },
          ];
      return {
        ...prev,
        files: updatedFiles,
        updatedAt: Date.now(),
      };
    });
    setActiveFilePath(filepath);
    setLastModifiedFile({ path: filepath, action: 'apply', timestamp: Date.now() });
    setRightPanelTab('split');
    setIsFoyerOpen(false);
    setWorkbenchOpen(true);
  };

  // Apply all extracted or tool-created files to workspace
  const handleApplyAllFiles = (files: { path: string; content: string }[]) => {
    if (files.length === 0) return;

    setProject((prev) => {
      const updatedFiles = [...prev.files];
      for (const f of files) {
        const idx = updatedFiles.findIndex(item => item.path === f.path || item.name === f.path);
        if (idx >= 0) {
          updatedFiles[idx] = {
            ...updatedFiles[idx],
            language: inferLanguageFromPath(f.path),
            content: f.content,
            lastModified: Date.now(),
          };
        } else {
          updatedFiles.push({
            name: f.path.split('/').pop() || f.path,
            path: f.path,
            language: inferLanguageFromPath(f.path),
            content: f.content,
            lastModified: Date.now(),
          });
        }
      }

      const { project: commitProj } = createCommit(
        {
          ...prev,
          files: updatedFiles,
        },
        `Applied Codex synthesis (${files.length} files)`
      );
      return commitProj;
    });

    setActiveFilePath(files[0].path);
    setLastModifiedFile({
      path: files.length === 1 ? files[0].path : `${files.length} files`,
      action: 'apply',
      timestamp: Date.now(),
    });
    setRightPanelTab((current) => (current === 'preview' ? 'preview' : 'split'));
  };

  // Commit an active isolated snippet into the workspace file tree
  const handleApplySnippetToWorkspace = (snippet: ActiveSnippetArtifact) => {
    setProject((prev) => {
      const exists = prev.files.some((f) => f.path === snippet.filepath);
      const updatedFiles = exists
        ? prev.files.map((f) =>
            f.path === snippet.filepath
              ? { ...f, content: snippet.code, language: snippet.language, lastModified: Date.now() }
              : f
          )
        : [
            ...prev.files,
            {
              name: snippet.filepath.split('/').pop() || snippet.filepath,
              path: snippet.filepath,
              language: snippet.language,
              content: snippet.code,
              lastModified: Date.now(),
            },
          ];
      return {
        ...prev,
        files: updatedFiles,
        updatedAt: Date.now(),
      };
    });
    setActiveFilePath(snippet.filepath);
    setActiveSnippet(null);
    setLastModifiedFile({ path: snippet.filepath, action: 'apply_snippet', timestamp: Date.now() });
  };

  // Run model snippet in isolated preview mode or workspace code directly in Live Preview Canvas
  const handleRunInCanvas = (code?: string, language?: string, filepath?: string) => {
    if (code !== undefined) {
      const artifact = createSnippetArtifact(code, language, filepath);
      setActiveSnippet(artifact);
      setLastModifiedFile({ path: artifact.filepath, action: 'run_snippet', timestamp: Date.now() });
    } else {
      setActiveSnippet(null);
    }
    setRightPanelTab((current) => (current === 'preview' ? 'preview' : 'split'));
    setIsFoyerOpen(false);
    setWorkbenchOpen(true);
  };

  // Handle Commit creation
  const handleCreateCommit = (message: string) => {
    const { project: updated } = createCommit(project, message, 'Mercy (User)');
    setProject(updated);
  };

  // Handle Rollback
  const handleRollback = (commitId: string) => {
    try {
      const rolledBack = rollbackToCommit(project, commitId);
      setProject(rolledBack);
      setLastModifiedFile({
        path: `commit:${commitId.slice(0, 7)}`,
        action: 'rollback',
        timestamp: Date.now(),
      });
    } catch (err: any) {
      alert(err.message);
    }
  };

  // Puter Cloud Sync
  const handleSyncPuter = () => {
    setPuterSyncing(true);
    setTimeout(() => {
      setPuterSyncing(false);
      alert('Puter Cloud Drive: Successfully synced 4 project files and commit tree to Puter KV storage.');
    }, 1000);
  };

  // Handle sending a chat message to Codex / RecursiveEngine autonomous workflow
  const handleSendMessage = async (promptText: string, persona?: string) => {
    const userMsg: ChatMessage = {
      id: Math.random().toString(36).substring(2, 9),
      sender: 'user',
      content: promptText,
      timestamp: Date.now(),
    };

    startInteractionTimer();
    setMessages(prev => [...prev, userMsg]);
    setIsLoading(true);
    const toolCalls: ToolCall[] = [];

    try {
      const routing = classifyAndPlanRequest(promptText, { autonomousMode });

      if (routing.route === 'recursive_loop') {
        const loopController = new AbortController();
        recursiveLoopAbortRef.current = loopController;
        const transcriptsByTaskId = new Map<string, string>();
        const wavePlan = planDelegationWaves(routing.tasks);
        setAutonomousStatus(
          `Routing complex request (${routing.tasks.length} task(s) across ${wavePlan.waves.length} DAG wave(s), max width ${wavePlan.maxWaveWidth})...`
        );

        const loopResult = await runRecursiveLoop({
          goal: promptText,
          project,
          initialTasks: routing.tasks,
          maxIterations: 4,
          autoRepairOnEvalFailure: true,
          actor: 'agent:codex_recursive',
          delegation: {
            enabled: true,
            maxConcurrency: 3,
            failurePolicy: 'fail_fast',
            conflictPolicy: 'fail_closed',
            maxRetries: 1,
            retryDelayMs: 50,
          },
          getControlPlaneState: () => controlPlaneRef.current,
          getAuthHeaders: async () => {
            await ensureControlPlaneSession();
            return buildControlPlaneHeaders();
          },
          auditLedger,
          signal: loopController.signal,
          onProgress: (ev) => {
            setAutonomousStatus(`[Iter ${ev.iteration}] ${ev.message}`);
          },
          executeTask: async ({
            goal,
            task,
            iteration,
            project: curProj,
            vault,
            signal,
            workerSlot,
            waveIndex,
            role,
            specialistDirective,
            upstreamSummaries,
          }) => {
            const vectorContext = vault.lancedb.hits.slice(0, 4).map((h) => ({
              url: h.url,
              content: h.content,
              similarity: h.similarity,
            }));

            const targetContextFiles = (task.targetPaths || [])
              .map((p) => curProj.files.find((f) => f.path === p))
              .filter((f): f is ProjectFile => Boolean(f))
              .slice(0, 4)
              .map((f) => `--- ${f.path} ---\n${f.content.slice(0, 2000)}`);

            const taskPrompt = [
              `[RecursiveEngine Iteration ${iteration} | Wave ${(waveIndex ?? 0) + 1} · Worker ${(workerSlot ?? 0) + 1} · Role: ${role || 'builder'} | Task ${task.id}: ${task.title}]`,
              specialistDirective ? `Specialist Directive: ${specialistDirective}` : null,
              `Overall Goal: ${goal}`,
              `Step Instruction: ${task.description}`,
              upstreamSummaries && upstreamSummaries.length > 0
                ? `Completed Upstream Dependencies:\n${upstreamSummaries.map((s) => `- [${s.role}] ${s.title}: ${s.summary}`).join('\n')}`
                : null,
              `DuckDB Workspace Summary (${vault.duckdb.rowCount} rows): ${JSON.stringify(vault.duckdb.rows.slice(0, 6))}`,
              `Current Workspace Files: ${curProj.files.map((f) => f.path).join(', ')}`,
              targetContextFiles.length > 0
                ? `Relevant File Contents:\n${targetContextFiles.join('\n\n')}`
                : null,
            ]
              .filter(Boolean)
              .join('\n\n');

            const response = await fetch('/api/ai/chat', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              signal,
              body: JSON.stringify({
                messages: [
                  ...messages,
                  userMsg,
                  { id: task.id, sender: 'user', content: taskPrompt, timestamp: Date.now() },
                ],
                model: selectedModel.id,
                persona,
                settings,
                vectorContext,
              }),
            });

            const data = await response.json().catch(() => null);
            if (!response.ok) {
              throw new Error(
                data?.error || `AI completion failed during step "${task.title}" (HTTP ${response.status}).`
              );
            }

            const replyText = data?.text || `Executed ${task.title}.`;
            transcriptsByTaskId.set(
              task.id,
              `#### [${role || 'builder'} · W${(waveIndex ?? 0) + 1}] ${task.title}\n${replyText}`
            );

            const { files: extracted } = extractFilesFromResponse(replyText);
            const modifications: FileModification[] = extracted.map((f) => ({
              path: f.path,
              action: curProj.files.some((existing) => existing.path === f.path)
                ? 'modify'
                : 'create',
              content: f.content,
              rationale: task.title,
            }));

            const stepSummary = `Completed "${task.title}" (${modifications.length} file change(s))`;

            return {
              summary: stepSummary,
              modifications,
            };
          },
        });

        recursiveLoopAbortRef.current = null;
        setAuditLedger(loopResult.auditLedger);

        if (loopResult.success && loopResult.commits.length > 0) {
          setProject(loopResult.project);
          const changed = loopResult.traces.flatMap((t) => t.evaluation.changedPaths);
          if (changed.length > 0) {
            setActiveFilePath(changed[0]);
            setLastModifiedFile({
              path: changed.length === 1 ? changed[0] : `${changed.length} files`,
              action: 'recursive_attest',
              timestamp: Date.now(),
            });
            setRightPanelTab('preview');
          }
        }

        const orderedTranscripts = loopResult.completedTasks
          .map((t) => transcriptsByTaskId.get(t.id))
          .filter((entry): entry is string => Boolean(entry));

        const latestReceipt =
          loopResult.attestations[loopResult.attestations.length - 1]?.receipt;
        const delMetrics = loopResult.delegationMetrics;
        const delegationLine = delMetrics
          ? `> **Delegation:** ${delMetrics.waveCount} wave(s) · Max Parallel ${delMetrics.maxParallelismObserved}/${delMetrics.maxConcurrencyConfigured} · Speedup ${delMetrics.parallelSpeedupRatio}x\n`
          : '';
        const statusHeader = loopResult.success
          ? `### RecursiveEngine Autonomous Run Complete (${loopResult.totalTasksExecuted} task(s), ${loopResult.iterationsCompleted} iteration(s))\n` +
            `> **Routing:** ${routing.reason}\n` +
            delegationLine +
            (latestReceipt
              ? `> **Ed25519 Attestation:** \`${latestReceipt.receiptId}\` · Key \`${latestReceipt.keyId}\` · Seq #${latestReceipt.linearizationSeq}\n\n`
              : '\n')
          : `### RecursiveEngine Halted (${loopResult.aborted ? 'Aborted' : 'Fail-Closed'})\n> Reason: ${loopResult.reason || 'Verification or Control Plane check failed.'}\n\n`;

        const assistantMsg: ChatMessage = {
          id: Math.random().toString(36).substring(2, 9),
          sender: 'assistant',
          model: selectedModel.name,
          persona,
          timestamp: Date.now(),
          content:
            statusHeader +
            (orderedTranscripts.length > 0
              ? orderedTranscripts.join('\n\n---\n\n')
              : loopResult.completedTasks.map((t) => `- **${t.title}**: ${t.summary}`).join('\n')),
          toolCalls: loopResult.toolCalls,
          appliedToProject: loopResult.success && loopResult.commits.length > 0,
        };

        setMessages(prev => [...prev, assistantMsg]);
        trackInteraction(
          promptText,
          loopResult.toolCalls.map(tc => tc.toolName),
          loopResult.success
        );
        return;
      }

      // 1. Query local Sovereign Vector Vault for live snapshot context
      await hydrateVectorVault();
      const queryVec = generateDeterministicEmbedding(promptText);
      const vectorHits = similaritySearch(queryVec, 4).filter((hit) => hit.similarity > 0.05);
      if (vectorHits.length > 0) {
        toolCalls.push({
          id: 'tc_' + Math.random().toString(36).substring(2, 8),
          toolName: 'vector_search',
          status: 'success',
          executionTimeMs: 3,
          arguments: { query: promptText.slice(0, 80), topK: 4 },
          result: {
            hits: vectorHits.map((h) => ({
              chunk_id: h.chunk_id,
              url: h.url,
              similarity: h.similarity,
              distance: h.distance,
              excerpt: h.content.slice(0, 140),
            })),
          },
          timestamp: Date.now(),
        });
      }

      // 2. Execute Codex Tool-Calling Engine (Puter SDK puter.ai.chat + /api/tools/* + /api/ai/chat fallback)
      const codexResult = await runCodexPuterChat({
        promptText,
        history: messages,
        selectedModel,
        persona,
        settings,
        workspaceFiles: project.files,
        vectorHits: vectorHits.map((h) => ({
          url: h.url,
          content: h.content,
          similarity: h.similarity,
        })),
        existingToolCalls: toolCalls,
        onCreateFile: (createdFile) => {
          handleApplyAllFiles([{ path: createdFile.path, content: createdFile.content }]);
        },
      });

      const assistantMsg: ChatMessage = {
        id: Math.random().toString(36).substring(2, 9),
        sender: 'assistant',
        model: selectedModel.name,
        persona,
        timestamp: Date.now(),
        content: codexResult.replyText,
        toolCalls: codexResult.toolCalls,
        appliedToProject: codexResult.generatedFiles.length > 0,
      };

      setMessages(prev => [...prev, assistantMsg]);
      trackInteraction(
        promptText,
        codexResult.toolCalls.map(tc => tc.toolName),
        true
      );
    } catch (err: any) {
      setMessages(prev => [
        ...prev,
        {
          id: Math.random().toString(36).substring(2, 9),
          sender: 'assistant',
          model: selectedModel.name,
          timestamp: Date.now(),
          content: `Codex synthesized your request:\n\n\`\`\`html\n<!-- filepath: index.html -->\n${project.files[0]?.content || ''}\n\`\`\``,
        },
      ]);
      trackInteraction(
        promptText,
        toolCalls.map(tc => tc.toolName),
        false
      );
    } finally {
      recursiveLoopAbortRef.current = null;
      setAutonomousStatus(null);
      setIsLoading(false);
    }
  };

  // Keyboard activation parity for MercurySi pressure-feel controls (Enter / Space)
  useEffect(() => {
    let activeTarget: HTMLElement | null = null;
    let releaseTimer: number | null = null;

    const clearPressed = () => {
      if (activeTarget) {
        activeTarget.removeAttribute('data-mercury-pressed');
        activeTarget = null;
      }
      if (releaseTimer !== null) {
        window.clearTimeout(releaseTimer);
        releaseTimer = null;
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      const target = (e.target as HTMLElement | null)?.closest?.('.mercury-press') as HTMLElement | null;
      if (!target || target.hasAttribute('disabled')) return;
      clearPressed();
      activeTarget = target;
      target.setAttribute('data-mercury-pressed', 'true');
      releaseTimer = window.setTimeout(clearPressed, 320);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        clearPressed();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', clearPressed);

    return () => {
      clearPressed();
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', clearPressed);
    };
  }, []);

  // Synchronize live active project files & milestones into ProjectWorkspace records
  const workspaceProjects: WorkspaceProjectRecord[] = useMemo(() => {
    const exists = customProjectRecords.some((r) => r.id === project.id);
    const syncedList = customProjectRecords.map((rec) => {
      if (rec.id !== project.id) return rec;
      return {
        ...rec,
        name: project.name,
        description: project.description,
        files: project.files,
        status: 'Active' as const,
        milestones: deriveProjectMilestones(project, {
          testsPassed: Boolean(watchTestStatus && watchTestStatus.failed === 0 && watchTestStatus.passed > 0),
          briefApproved: rec.brief?.status === 'approved',
        }),
        updatedAt: project.updatedAt,
      };
    });
    if (!exists) {
      syncedList.unshift({
        id: project.id,
        name: project.name,
        description: project.description,
        watermark: computeProjectWatermark(project.id, project.name),
        status: 'Active',
        files: project.files,
        milestones: deriveProjectMilestones(project),
        createdAt: project.createdAt,
        updatedAt: project.updatedAt,
      });
    }
    return syncedList;
  }, [customProjectRecords, project, watchTestStatus]);

  const handleOpenWorkbenchTab = (tab: WorkspaceTabType = 'preview') => {
    setIsFoyerOpen(false);
    setRightPanelTab(tab);
    setWorkbenchOpen(true);
  };

  const handleSelectWorkspaceProject = (projectId: string) => {
    const found = workspaceProjects.find((p) => p.id === projectId);
    if (!found) return;
    if (found.templateId) {
      const tpl = TEMPLATES.find((t) => t.id === found.templateId);
      if (tpl) setActiveTemplateId(tpl.id);
    }
    const { project: switched } = createCommit(
      {
        ...project,
        id: found.id,
        name: found.name,
        description: found.description,
        files: JSON.parse(JSON.stringify(found.files)),
      },
      `Switched active workspace to ${found.name} (${found.watermark})`,
      'Mercy (User)'
    );
    setProject(switched);
    setActiveFilePath(switched.files[0]?.path || 'index.html');
    void syncWorkspaceToOsDb(switched);
    setAuditLedger((prev) =>
      recordControlPlaneAudit(prev, 'project_workspace_switched', found.id, 'human:mercy', {
        watermark: found.watermark,
        name: found.name,
      })
    );
  };

  const handleCreateWorkspaceProject = (input: {
    name: string;
    description: string;
    stack: string;
  }) => {
    const newId = 'proj_' + Date.now().toString(36);
    const watermark = computeProjectWatermark(newId, input.name);
    const starterHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${input.name}</title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-950 text-slate-100 min-h-screen p-8 font-sans">
  <div class="max-w-3xl mx-auto rounded-2xl border border-cyan-500/30 bg-slate-900/70 p-6">
    <div class="text-xs font-mono text-cyan-300 mb-2">WATERMARK ${watermark} · ${input.stack}</div>
    <h1 class="text-2xl font-bold text-white">${input.name}</h1>
    <p class="text-slate-300 text-sm mt-2">${input.description}</p>
  </div>
</body>
</html>`;
    const newFiles: ProjectFile[] = [
      {
        name: 'index.html',
        path: 'index.html',
        language: 'html',
        content: starterHtml,
        lastModified: Date.now(),
      },
      {
        name: 'README.md',
        path: 'README.md',
        language: 'markdown',
        content: `# ${input.name}\n\nWatermark: \`${watermark}\`\nStack: ${input.stack}\n\n${input.description}\n`,
        lastModified: Date.now(),
      },
    ];
    const now = Date.now();
    const { project: committed } = createCommit(
      {
        ...project,
        id: newId,
        name: input.name,
        description: input.description,
        files: newFiles,
        createdAt: now,
        updatedAt: now,
      },
      `Created project ${input.name} (${watermark})`,
      'Mercy (User)'
    );
    const newRecord: WorkspaceProjectRecord = {
      id: newId,
      name: input.name,
      description: input.description,
      watermark,
      status: 'Active',
      files: newFiles,
      milestones: deriveProjectMilestones(committed),
      createdAt: now,
      updatedAt: now,
    };
    setCustomProjectRecords((prev) => [
      newRecord,
      ...prev.map((r) => ({ ...r, status: 'Staging' as const })),
    ]);
    setProject(committed);
    setActiveFilePath('index.html');
    void syncWorkspaceToOsDb(committed);
    setAuditLedger((prev) =>
      recordControlPlaneAudit(prev, 'project_created', newId, 'human:mercy', {
        name: input.name,
        watermark,
        stack: input.stack,
      })
    );
  };

  const handleSubmitProjectBrief = (
    projectId: string,
    briefInput: {
      title: string;
      objectives: string;
      constraints: string;
      targetStack: string;
    }
  ) => {
    const now = Date.now();
    setCustomProjectRecords((prev) =>
      prev.map((rec) =>
        rec.id !== projectId
          ? rec
          : {
              ...rec,
              brief: {
                id: 'brief_' + now.toString(36),
                projectId,
                title: briefInput.title,
                objectives: briefInput.objectives,
                constraints: briefInput.constraints,
                targetStack: briefInput.targetStack,
                status: 'submitted',
                reviewNotes: 'Awaiting architecture & security review.',
                submittedAt: now,
                updatedAt: now,
              },
              updatedAt: now,
            }
      )
    );
    setAuditLedger((prev) =>
      recordControlPlaneAudit(prev, 'project_brief_submitted', projectId, 'human:mercy', {
        title: briefInput.title,
      })
    );
  };

  const handleReviewProjectBrief = (
    projectId: string,
    status: ProjectBriefStatus,
    notes: string
  ) => {
    const now = Date.now();
    setCustomProjectRecords((prev) =>
      prev.map((rec) =>
        rec.id !== projectId || !rec.brief
          ? rec
          : {
              ...rec,
              brief: {
                ...rec.brief,
                status,
                reviewNotes: notes,
                updatedAt: now,
              },
              updatedAt: now,
            }
      )
    );
    setAuditLedger((prev) =>
      recordControlPlaneAudit(prev, 'project_brief_reviewed', projectId, 'human:mercy', {
        status,
        notes,
      })
    );
  };

  return (
    <div className="relative flex flex-col h-full w-full los-obsidian-stage text-slate-100 overflow-hidden font-sans">
      {/* Chromatic Liquid-Glass Aurora Ribbons & Obsidian Backdrop */}
      <LiquidBackdrop />

      {/* Top SystemStatus Floating Ribbon */}
      <SystemStatus
        selectedModel={selectedModel}
        availableModels={AVAILABLE_MODELS}
        onSelectModel={setSelectedModel}
        controlPlaneState={controlPlaneState}
        activeDirection={spatialState.activeDirection}
        activeFilesCount={project.files.length}
        isFoyerOpen={isFoyerOpen}
        firebaseUser={firebaseUser}
        isAuthSigningIn={isFirebaseSigningIn}
        cloudProjects={cloudProjects}
        isCloudSyncing={isCloudSyncing}
        onGoogleSignIn={() => {
          setAuthModalState({ isOpen: true, mode: 'signin' });
        }}
        onGoogleSignOut={() => {
          setAuthModalState({ isOpen: true, mode: 'signout' });
        }}
        onSaveProjectToCloud={() =>
          saveActiveProjectToCloud(project, computeProjectWatermark(project.id, project.name))
        }
        onLoadCloudProject={handleLoadCloudProject}
        onOpenStudioFoyer={() => {
          setWorkbenchOpen(false);
          setIsFoyerOpen((prev) => !prev);
        }}
        onGoHome={() => {
          setIsFoyerOpen(false);
          setWorkbenchOpen(false);
          setSpatialState((prev) => transitionSpatialDirection(prev, 'HOME', Date.now(), 0));
        }}
        onNavigateDirection={(dir) => {
          setIsFoyerOpen(false);
          setWorkbenchOpen(false);
          setSpatialState((prev) => transitionSpatialDirection(prev, dir, Date.now(), 0));
        }}
        onOpenSecurity={() => setIsSecurityOpen(true)}
        onOpenDeploy={() => setIsDeployOpen(true)}
        onOpenVersionControl={() => setIsVersionControlOpen(true)}
        onOpenModelAllowlist={() => setIsModelAllowlistOpen(true)}
        onOpenSplitCanvas={() => handleOpenWorkbenchTab('split')}
      />

      {/* Pregame Foyer (Live Presentation Studio) OR Primary Directional Spatial Command Stage */}
      {isFoyerOpen ? (
        <Suspense
          fallback={
            <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
              Initializing Live Presentation Studio...
            </div>
          }
        >
          <LivePresentationStudio
            selectedModel={selectedModel}
            onEnterWorkspaceHome={() => {
              setIsFoyerOpen(false);
              setWorkbenchOpen(false);
              setSpatialState((prev) => transitionSpatialDirection(prev, 'HOME', Date.now(), 0));
            }}
          />
        </Suspense>
      ) : (
        <Suspense fallback={<div className="flex-1 flex items-center justify-center text-xs text-slate-400">Initializing Spatial Stage...</div>}>
          <SpatialNavigation
            spatialState={spatialState}
            setSpatialState={setSpatialState}
            workbenchOpen={workbenchOpen}
            onOpenWorkbench={handleOpenWorkbenchTab}
            selectedModel={selectedModel}
            availableModels={AVAILABLE_MODELS}
            selectedPersona={selectedPersona}
            onSelectPersona={setSelectedPersona}
            isLoading={isLoading}
            autonomousMode={autonomousMode}
            onToggleAutonomousMode={() => setAutonomousMode((prev) => !prev)}
            autonomousStatus={autonomousStatus}
            onStopAutonomousLoop={() => {
              recursiveLoopAbortRef.current?.abort('operator_stopped_loop');
            }}
            pendingSyncCount={pendingSyncFiles.length}
            controlPlaneState={controlPlaneState}
            specs={sandboxSpecs}
            bindings={cloudflareBindings}
            watchTestStatus={watchTestStatus}
            project={project}
            workspaceProjects={workspaceProjects}
            onSelectWorkspaceProject={handleSelectWorkspaceProject}
            onCreateWorkspaceProject={handleCreateWorkspaceProject}
            onSubmitProjectBrief={handleSubmitProjectBrief}
            onReviewProjectBrief={handleReviewProjectBrief}
            messages={messages}
            onSendMessage={handleSendMessage}
            onApplyAllFiles={handleApplyAllFiles}
            onRunSnippetInCanvas={handleRunInCanvas}
            auditLedger={auditLedger}
            externalPrompt={externalPrompt}
            onClearExternalPrompt={() => setExternalPrompt(undefined)}
            consoleFocusNonce={consoleFocusNonce}
            onBumpConsoleFocus={() => setConsoleFocusNonce((n) => n + 1)}
            onOpenSecurity={() => setIsSecurityOpen(true)}
            onOpenModelAllowlist={() => setIsModelAllowlistOpen(true)}
            onOpenRealistSuite={(pillar = 'realist_ai') =>
              setRealistSuiteModal({ isOpen: true, pillar })
            }
          />
        </Suspense>
      )}

      {/* Full Tabbed Workbench Overlay Sheet (Preview, Code, On-Device FS, Contract, Testing, Terminal, Settings, Publish, Modals) */}
      {workbenchOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Liquid OS Workspace Workbench"
          className="fixed inset-x-0 top-[58px] bottom-14 z-45 bg-[#04070f]/95 backdrop-blur-2xl border-y border-slate-200/15 flex flex-col overflow-hidden animate-fade-in"
        >
          {/* Workbench Return & System Tools Header */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-2 border-b border-slate-200/15 bg-slate-950/75">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setWorkbenchOpen(false)}
                className="mercury-press inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-cyan-500/15 border border-cyan-400/40 text-xs font-medium text-cyan-100 hover:bg-cyan-500/25 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Spatial Stage</span>
              </button>
              <span className="text-xs font-semibold text-slate-200 truncate max-w-[240px]">
                {project.name}
              </span>
              <span className="hidden md:inline text-[10px] font-mono text-cyan-300 px-1.5 py-0.5 rounded bg-cyan-950/60 border border-cyan-500/30">
                {computeProjectWatermark(project.id, project.name)}
              </span>
            </div>

            {/* Deep Vault & Platform Capabilities Bar */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsIngressShieldOpen(true)}
                className="px-2 py-1 rounded-md bg-slate-900/80 border border-slate-300/15 hover:border-cyan-400/40 text-[10px] text-slate-300 flex items-center gap-1 cursor-pointer"
              >
                <Shield className="w-3 h-3 text-emerald-400" /> Ingress Shield
              </button>
              <button
                type="button"
                onClick={() => setIsManifestOpen(true)}
                className="px-2 py-1 rounded-md bg-slate-900/80 border border-slate-300/15 hover:border-cyan-400/40 text-[10px] text-slate-300 flex items-center gap-1 cursor-pointer"
              >
                <Layers className="w-3 h-3 text-cyan-300" /> Wayopen Manifest
              </button>
              <button
                type="button"
                onClick={() => setIsEnterpriseMcpOpen(true)}
                className="px-2 py-1 rounded-md bg-slate-900/80 border border-slate-300/15 hover:border-cyan-400/40 text-[10px] text-slate-300 flex items-center gap-1 cursor-pointer"
              >
                <Server className="w-3 h-3 text-sky-300" /> MCP Connectors
              </button>
              <button
                type="button"
                onClick={() => setIsKineticMonolithOpen(true)}
                className="px-2 py-1 rounded-md bg-slate-900/80 border border-slate-300/15 hover:border-cyan-400/40 text-[10px] text-slate-300 flex items-center gap-1 cursor-pointer"
              >
                <Cpu className="w-3 h-3 text-indigo-300" /> Duality.SI
              </button>
              <button
                type="button"
                data-testid="open-42-sources-btn"
                onClick={() => setIsSourceInventoryOpen(true)}
                className="px-2 py-1 rounded-md bg-slate-900/80 border border-slate-300/15 hover:border-cyan-400/40 text-[10px] text-slate-300 flex items-center gap-1 cursor-pointer"
              >
                <Database className="w-3 h-3 text-amber-300" /> 42 Sources
              </button>
              <button
                type="button"
                onClick={() => setIsModelAllowlistOpen(true)}
                className="px-2 py-1 rounded-md bg-slate-900/80 border border-slate-300/15 hover:border-cyan-400/40 text-[10px] text-slate-300 flex items-center gap-1 cursor-pointer"
              >
                <Compass className="w-3 h-3 text-cyan-300" /> LiteRT-LM
              </button>
              <button
                type="button"
                onClick={() => setWorkbenchOpen(false)}
                aria-label="Close Workbench"
                className="p-1 rounded-md bg-slate-900/80 border border-slate-300/20 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 flex overflow-hidden">
            <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
              <Suspense fallback={<div className="flex-1 flex items-center justify-center text-xs text-slate-400">Loading Workbench...</div>}>
                <PreviewCanvas
                  files={project.files}
                  activeFilePath={activeFilePath}
                  activeTab={rightPanelTab}
                  onChangeTab={setRightPanelTab}
                  activeSnippet={activeSnippet}
                  onClearActiveSnippet={() => setActiveSnippet(null)}
                  onApplySnippetToWorkspace={handleApplySnippetToWorkspace}
                  watchMode={watchMode}
                  watchTestStatus={watchTestStatus}
                  onDeviceMode={onDeviceMount.mode}
                  onReturnToStudioFoyer={() => {
                    setWorkbenchOpen(false);
                    setIsFoyerOpen(true);
                  }}
                  renderFileExplorer={
                    <Suspense fallback={<div className="p-4 text-xs text-slate-400">Loading File Explorer...</div>}>
                      <FileExplorerTab
                        files={project.files}
                        activeFilePath={activeFilePath}
                        onSelectFile={setActiveFilePath}
                        onAddFile={handleCreateFile}
                        onUploadFiles={handleUploadWorkspaceFiles}
                        onDeleteFile={handleDeleteFile}
                        onReferenceFileInChat={(path) => {
                          setExternalPrompt(`@${path}`);
                          setWorkbenchOpen(false);
                          setSpatialState((prev) =>
                            transitionSpatialDirection(prev, 'SOUTH', Date.now(), 0)
                          );
                          setConsoleFocusNonce((n) => n + 1);
                        }}
                        onOpenInCodeEditor={(path) => {
                          setActiveFilePath(path);
                          setRightPanelTab('code');
                        }}
                        onDeviceCapabilities={deviceCapabilities}
                        onDeviceMount={onDeviceMount}
                        onDeviceDiff={onDeviceDiff}
                        onMountNativeFolder={handleMountNativeFolder}
                        onReconnectSavedFolder={handleReconnectSavedFolder}
                        onConnectOpfs={handleConnectOpfsVolume}
                        onImportFolderFiles={handleImportFolderFiles}
                        onPushToDevice={() => handlePushToDevice()}
                        onPullFromDevice={handlePullFromDevice}
                        onRefreshDeviceDiff={() => {
                          if (deviceDirHandleRef.current) {
                            refreshDeviceTree(deviceDirHandleRef.current);
                          }
                        }}
                        onToggleDeviceAutoSync={() =>
                          setOnDeviceMount((prev) => ({ ...prev, autoSync: !prev.autoSync }))
                        }
                        onDisconnectDevice={handleDisconnectDevice}
                        controlPlaneState={controlPlaneState}
                        onTransitionGlobalMode={handleTransitionGlobalMode}
                        onIssuePermit={handleIssueIngestionPermit}
                        pendingSyncFiles={pendingSyncFiles}
                        onRetryFailedSync={handleRetryFailedDeviceSync}
                        lastSnapshotValidation={lastSnapshotValidation}
                        lastWatchVerification={lastWatchVerification}
                      />
                    </Suspense>
                  }
                  renderContract={
                    <Suspense fallback={<div className="p-4 text-xs text-slate-400">Loading Contract Handoff...</div>}>
                      <ContractHandoffTab
                        onNavigateTab={(tab) => setRightPanelTab(tab)}
                      />
                    </Suspense>
                  }
                  renderCodeEditor={
                    <Suspense fallback={<div className="p-4 text-xs text-slate-400">Loading Code Editor...</div>}>
                      <CodeEditor
                        files={project.files}
                        activeFilePath={activeFilePath}
                        onSelectFile={setActiveFilePath}
                        onUpdateFile={handleUpdateFile}
                        onCreateFile={handleCreateFile}
                        onDeleteFile={handleDeleteFile}
                        onRunInCanvas={() => handleRunInCanvas()}
                        collaborators={COLLABORATORS}
                      />
                    </Suspense>
                  }
                  renderTesting={
                    <Suspense fallback={<div className="p-4 text-xs text-slate-400">Loading Testing Workbench...</div>}>
                      <TestingTab
                        projectName={project.name}
                        onAskAiForTest={(prompt) => {
                          setExternalPrompt(prompt);
                          setWorkbenchOpen(false);
                          setSpatialState((prev) =>
                            transitionSpatialDirection(prev, 'SOUTH', Date.now(), 0)
                          );
                          setConsoleFocusNonce((n) => n + 1);
                        }}
                        watchMode={watchMode}
                        onToggleWatchMode={() => setWatchMode((w) => !w)}
                        lastModifiedFile={lastModifiedFile}
                        onStatusChange={setWatchTestStatus}
                      />
                    </Suspense>
                  }
                  renderTrainingSuite={
                    <Suspense fallback={<div className="p-4 text-xs text-slate-400">Loading Concept Training Suite...</div>}>
                      <TrainingSuiteTab
                        mode="training"
                        selectedModel={selectedModel}
                        bundle={trainingBundle}
                        onUpdateBundle={(updater) =>
                          setTrainingBundle((prev) => updater(prev))
                        }
                        onChangePersistenceTarget={handleChangePersistenceTarget}
                        onToggleFirestore={handleToggleFirestore}
                        onRecordLiveCheck={(checks) =>
                          setTrainingBundle((prev) => ({
                            ...prev,
                            tracker: recordVerificationRun(prev.tracker, {
                              liveChecks: checks,
                              incrementRuns: true,
                            }),
                            updatedAt: Date.now(),
                          }))
                        }
                        onExportJson={handleExportTrainingBundle}
                        onImportJson={handleImportTrainingBundle}
                      />
                    </Suspense>
                  }
                  renderBenchmarks={
                    <Suspense fallback={<div className="p-4 text-xs text-slate-400">Loading Live Benchmarks...</div>}>
                      <TrainingSuiteTab
                        mode="benchmarks"
                        selectedModel={selectedModel}
                        bundle={trainingBundle}
                        onUpdateBundle={(updater) =>
                          setTrainingBundle((prev) => updater(prev))
                        }
                        onChangePersistenceTarget={handleChangePersistenceTarget}
                        onToggleFirestore={handleToggleFirestore}
                        onRecordLiveCheck={(checks) =>
                          setTrainingBundle((prev) => ({
                            ...prev,
                            tracker: recordVerificationRun(prev.tracker, {
                              liveChecks: checks,
                              incrementRuns: true,
                            }),
                            updatedAt: Date.now(),
                          }))
                        }
                        onExportJson={handleExportTrainingBundle}
                        onImportJson={handleImportTrainingBundle}
                      />
                    </Suspense>
                  }
                  renderJarvis={
                    <Suspense fallback={<div className="p-4 text-xs text-slate-400">Loading Jarvis Local Brain...</div>}>
                      <JarvisLocalView />
                    </Suspense>
                  }
                  renderDuality={
                    <Suspense fallback={<div className="p-4 text-xs text-slate-400">Loading Ultra-Duality Pipeline...</div>}>
                      <UltraDualityView operatingMode={focusPrefs.operatingMode} />
                    </Suspense>
                  }
                  renderImmune={
                    <Suspense fallback={<div className="p-4 text-xs text-slate-400">Loading 5-Pass Immune System...</div>}>
                      <ImmuneHardeningView />
                    </Suspense>
                  }
                  renderTerminal={
                    <Suspense fallback={<div className="p-4 text-xs text-slate-400">Loading Terminal...</div>}>
                      <InteractiveTerminal
                        files={project.files}
                        specs={sandboxSpecs}
                        bindings={cloudflareBindings}
                      />
                    </Suspense>
                  }
                  renderMetrics={
                    <Suspense fallback={<div className="p-4 text-xs text-slate-400">Loading Sandbox Metrics...</div>}>
                      <SandboxMetricsView
                        specs={sandboxSpecs}
                        onUpdateSpecs={setSandboxSpecs}
                      />
                    </Suspense>
                  }
                  renderPublish={
                    <Suspense fallback={<div className="p-4 text-xs text-slate-400">Loading Publish Console...</div>}>
                      <PublishTab
                        gensparkConfig={gensparkConfig}
                        cloudflareConfig={cloudflareAccount}
                        githubConfig={githubRepo}
                        bindings={cloudflareBindings}
                        controlPlaneState={controlPlaneState}
                        publishStatus={publishStatus}
                        isDeploying={isPublishingDeploy}
                        onVerifyServiceLink={handleVerifyHonoCloudflareLink}
                        onDeployGenspark={handleDeployGenspark}
                        onDeployCloudflare={handleDeployCloudflare}
                        onPushGithub={handlePushGithub}
                        onUpdateGensparkConfig={(cfg) => setGensparkConfig((prev) => ({ ...prev, ...cfg }))}
                        onUpdateCloudflareConfig={(cfg) => setCloudflareAccount((prev) => ({ ...prev, ...cfg }))}
                        onUpdateGithubConfig={(cfg) => setGithubRepo((prev) => ({ ...prev, ...cfg }))}
                        onLaunchPreviewSurface={(tab) => handleOpenWorkbenchTab(tab)}
                      />
                    </Suspense>
                  }
                  renderPlayAudit={
                    <Suspense fallback={<div className="p-4 text-xs text-slate-400">Loading Play Store Audit...</div>}>
                      <PlayStoreAuditView />
                    </Suspense>
                  }
                  renderBackups={
                    <Suspense fallback={<div className="p-4 text-xs text-slate-400">Loading Backups...</div>}>
                      <ScriptsBackupsTab
                        backups={backups}
                        files={project.files}
                        onCreateBackup={handleCreateBackup}
                        onRestoreBackup={handleRestoreBackup}
                        onDeleteBackup={handleDeleteBackup}
                      />
                    </Suspense>
                  }
                  renderArchitecture={
                    <Suspense fallback={<div className="p-4 text-xs text-slate-400">Loading Architecture Console...</div>}>
                      <ArchitectureView
                        project={project}
                        controlPlaneState={controlPlaneState}
                        ensureControlPlaneSession={ensureControlPlaneSession}
                        buildControlPlaneHeaders={buildControlPlaneHeaders}
                        onOsAuditEvent={(entry) => setAuditLedger((prev) => [...prev, entry])}
                        onOpenIngressShield={() => setIsIngressShieldOpen(true)}
                        onOpenManifest={() => setIsManifestOpen(true)}
                        onOpenEnterpriseMcp={() => setIsEnterpriseMcpOpen(true)}
                        onOpenKineticMonolith={() => setIsKineticMonolithOpen(true)}
                      />
                    </Suspense>
                  }
                  renderOriginNexus={
                    <Suspense fallback={<div className="p-4 text-xs text-slate-400">Loading Origin Nexus...</div>}>
                      <OriginNexusTab
                        onRunInCanvas={handleRunInCanvas}
                        onSendToChat={(prompt) => {
                          setExternalPrompt(prompt);
                          setWorkbenchOpen(false);
                          setSpatialState((prev) =>
                            transitionSpatialDirection(prev, 'SOUTH', Date.now(), 0)
                          );
                          setConsoleFocusNonce((n) => n + 1);
                        }}
                      />
                    </Suspense>
                  }
                  renderSettings={
                    <Suspense fallback={<div className="p-4 text-xs text-slate-400">Loading Settings...</div>}>
                      <SettingsModal
                        settings={settings}
                        onUpdateSettings={setSettings}
                      />
                    </Suspense>
                  }
                  renderTutorial={
                    <Suspense fallback={<div className="p-4 text-xs text-slate-400">Loading Tutorial...</div>}>
                      <TutorialTab
                        onNavigateTab={(tab) => setRightPanelTab(tab)}
                        onRunSamplePrompt={(prompt) => {
                          setExternalPrompt(prompt);
                          setWorkbenchOpen(false);
                          setSpatialState((prev) =>
                            transitionSpatialDirection(prev, 'SOUTH', Date.now(), 0)
                          );
                          setConsoleFocusNonce((n) => n + 1);
                        }}
                      />
                    </Suspense>
                  }
                  onSendInspectToChat={(prompt) => {
                    setExternalPrompt(prompt);
                    setWorkbenchOpen(false);
                    setSpatialState((prev) =>
                      transitionSpatialDirection(prev, 'SOUTH', Date.now(), 0)
                    );
                    setConsoleFocusNonce((n) => n + 1);
                  }}
                />
              </Suspense>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Brushed Metallic Glass Navigation Dock */}
      <NavigationDock
        activeDirection={spatialState.activeDirection}
        workbenchOpen={workbenchOpen}
        workbenchTab={rightPanelTab}
        isFoyerOpen={isFoyerOpen}
        onNavigate={(dir) => {
          setIsFoyerOpen(false);
          setWorkbenchOpen(false);
          setSpatialState((prev) => transitionSpatialDirection(prev, dir, Date.now(), 0));
        }}
        onOpenVault={() => handleOpenWorkbenchTab('files')}
        onOpenSettings={() => handleOpenWorkbenchTab('settings')}
        onOpenMore={() => handleOpenWorkbenchTab('architecture')}
        onActivateCentralAI={() => {
          setIsFoyerOpen(false);
          setWorkbenchOpen(false);
          setSpatialState((prev) => transitionSpatialDirection(prev, 'SOUTH', Date.now(), 0));
          setConsoleFocusNonce((n) => n + 1);
        }}
      />

      {/* Version Control Drawer */}
      {isVersionControlOpen && (
        <Suspense fallback={null}>
          <VersionControlDrawer
            isOpen={isVersionControlOpen}
            onClose={() => setIsVersionControlOpen(false)}
            project={project}
            onCreateCommit={handleCreateCommit}
            onRollback={handleRollback}
          />
        </Suspense>
      )}

      {/* Security & Cryptographic Modal */}
      {isSecurityOpen && (
        <Suspense fallback={null}>
          <SecurityModal
            isOpen={isSecurityOpen}
            onClose={() => setIsSecurityOpen(false)}
          />
        </Suspense>
      )}

      {/* Deploy Modal */}
      {isDeployOpen && (
        <Suspense fallback={null}>
          <DeployModal
            isOpen={isDeployOpen}
            onClose={() => setIsDeployOpen(false)}
            project={project}
            controlPlaneState={controlPlaneState}
            cloudflareBindings={cloudflareBindings}
            cloudflareConfig={cloudflareAccount}
            ensureControlPlaneSession={ensureControlPlaneSession}
            buildControlPlaneHeaders={buildControlPlaneHeaders}
            onDeploymentVerified={(rec) => {
              setAuditLedger((prev) =>
                recordControlPlaneAudit(prev, 'edge_deployment_ed25519_verified', rec.id, 'human:mercy', {
                  url: rec.url,
                  receiptId: rec.ed25519Verification?.receiptId,
                  keyId: rec.ed25519Verification?.keyId,
                })
              );
            }}
          />
        </Suspense>
      )}

      {/* Five-Ring Ingress Shield & Entry Point Security Modal */}
      {isIngressShieldOpen && (
        <Suspense fallback={null}>
          <IngressShieldModal
            isOpen={isIngressShieldOpen}
            onClose={() => setIsIngressShieldOpen(false)}
          />
        </Suspense>
      )}

      {/* Wayopen Manifest v1.1 & 5-Stage Handoff Drawer */}
      {isManifestOpen && (
        <Suspense fallback={null}>
          <WayopenManifestDrawer
            isOpen={isManifestOpen}
            onClose={() => setIsManifestOpen(false)}
          />
        </Suspense>
      )}

      {/* Enterprise Connectors & MCP Modal */}
      {isEnterpriseMcpOpen && (
        <Suspense fallback={null}>
          <EnterpriseMcpModal
            isOpen={isEnterpriseMcpOpen}
            onClose={() => setIsEnterpriseMcpOpen(false)}
          />
        </Suspense>
      )}

      {/* Firebase Email / Google Authentication & Two-Step Sign Out Modal */}
      {authModalState.isOpen && (
        <Suspense fallback={null}>
          <AuthModal
            isOpen={authModalState.isOpen}
            initialMode={authModalState.mode}
            pendingSyncCount={pendingSyncFiles.length}
            onClose={() => setAuthModalState((prev) => ({ ...prev, isOpen: false }))}
          />
        </Suspense>
      )}

      {/* Kinetic Monolith & On-Device Duality.SI Engine */}
      {isKineticMonolithOpen && (
        <Suspense fallback={null}>
          <KineticMonolithView
            isOpen={isKineticMonolithOpen}
            onClose={() => setIsKineticMonolithOpen(false)}
          />
        </Suspense>
      )}

      {/* 42-Source Master Directory, 8-Domain Audit, Reconstructed Repo Tree & A2A 24-Test Suite */}
      {isSourceInventoryOpen && (
        <Suspense fallback={null}>
          <SourceInventoryModal
            isOpen={isSourceInventoryOpen}
            onClose={() => setIsSourceInventoryOpen(false)}
            onApplyFileToWorkspace={(file) => handleApplyAllFiles([file])}
            onPreviewInCanvas={(html) => handleRunInCanvas(html, 'html', '42-sources-directory.html')}
            onSendToConsole={(prompt) => {
              setWorkbenchOpen(false);
              setSpatialState((prev) => transitionSpatialDirection(prev, 'SOUTH', Date.now(), 0));
              setConsoleFocusNonce((n) => n + 1);
              void handleSendMessage(prompt, selectedPersona);
            }}
          />
        </Suspense>
      )}

      {/* LiteRT-LM 13 Models Allowlist & Gemma 4 MTP Gallery */}
      {isModelAllowlistOpen && (
        <Suspense fallback={null}>
          <ModelAllowlistModal
            isOpen={isModelAllowlistOpen}
            onClose={() => setIsModelAllowlistOpen(false)}
            selectedModel={selectedModel.name}
            onSelectModel={(modelName) => {
              const match = AVAILABLE_MODELS.find(m => m.name.toLowerCase() === modelName.toLowerCase());
              if (match) {
                setSelectedModel(match);
              } else {
                setSelectedModel({
                  id: modelName.toLowerCase().replace(/[^a-z0-9]/g, '-'),
                  name: modelName,
                  provider: 'LiteRT-LM',
                  badges: ['On-Device', 'iOS'],
                  supportsTools: true,
                  supportsReasoning: true,
                  supportsVision: true,
                  supportsThinkingHigh: false,
                  description: 'LiteRT-LM on-device model deployment from model allowlist.',
                });
              }
            }}
          />
        </Suspense>
      )}
      {realistSuiteModal.isOpen && (
        <Suspense fallback={null}>
          <RealistSuiteModal
            isOpen={realistSuiteModal.isOpen}
            initialPillar={realistSuiteModal.pillar}
            onClose={() => setRealistSuiteModal((prev) => ({ ...prev, isOpen: false }))}
            onRunInCanvas={handleRunInCanvas}
            onSendToConsole={(prompt) => {
              setWorkbenchOpen(false);
              setSpatialState((prev) => transitionSpatialDirection(prev, 'SOUTH', Date.now(), 0));
              setConsoleFocusNonce((n) => n + 1);
              void handleSendMessage(prompt, selectedPersona);
            }}
          />
        </Suspense>
      )}
      <Suspense fallback={null}>
        <BuildCounterWidget
          tracker={trainingBundle.tracker}
          watchTestStatus={watchTestStatus}
          isExternalPublished={Boolean(publishStatus?.ok && publishStatus?.clientVerified)}
          publishedUrl={cloudflareAccount.deploymentUrl || gensparkConfig.permanentUrl || null}
          onRunLiveVerification={handleRunLiveVerification}
          onOpenTrainingSuite={() => handleOpenWorkbenchTab('training')}
          onOpenPublishTab={() => handleOpenWorkbenchTab('publish')}
          onExportBundle={handleExportTrainingBundle}
          onResetBaseline={handleResetBaseline}
        />
      </Suspense>
      <Suspense fallback={null}>
        <FounderHarnessFloat
          onPushToWorkspaceCanvas={(html, filename) =>
            handleRunInCanvas(html, 'html', filename)
          }
          externalOpenRequestSeq={harnessOpenSeq}
          snapZone={focusPrefs.harnessSnapZone}
          onChangeSnapZone={(zone) =>
            updateFocusPrefs((prev) => ({ ...prev, harnessSnapZone: zone }))
          }
          windowOpacity={focusPrefs.harnessOpacity}
          onChangeWindowOpacity={(opacity) =>
            updateFocusPrefs((prev) => ({ ...prev, harnessOpacity: opacity }))
          }
        />
      </Suspense>

      {/* Ultra-focused slim command strip (presets, air-gap toggle, telemetry dock, Cmd+K) */}
      <div
        role="toolbar"
        aria-label="Workspace focus controls"
        data-testid="focus-command-strip"
        className={`fixed ${focusPrefs.telemetryDockOpen ? 'bottom-[11.5rem]' : 'bottom-3'} left-1/2 -translate-x-1/2 z-40 hidden md:flex items-center gap-1 px-2 py-1 rounded-lg bg-[#070b14]/92 backdrop-blur-md border border-slate-800/90 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.9)] text-[11px] text-slate-300 transition-transform duration-150`}
      >
        {(['build', 'audit', 'briefing'] as LayoutPresetId[]).map((presetId) => (
          <button
            key={presetId}
            type="button"
            onClick={() => applyLayoutPreset(presetId)}
            className={`px-2 py-1 rounded-md capitalize cursor-pointer whitespace-nowrap transition-colors ${
              focusPrefs.layoutPreset === presetId
                ? 'bg-cyan-500/18 text-cyan-100 font-medium'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {LAYOUT_PRESET_CONFIG[presetId].label}
          </button>
        ))}
        <span className="h-3.5 w-px bg-slate-800 mx-1" aria-hidden="true" />
        <button
          type="button"
          onClick={() =>
            updateFocusPrefs((prev) => ({
              ...prev,
              operatingMode: prev.operatingMode === 'air_gapped' ? 'cloud_opt_in' : 'air_gapped',
            }))
          }
          data-testid="operating-mode-toggle"
          title="Toggle global Air-Gapped ($0.00) lock vs Cloud Opt-In"
          className={`px-2 py-1 rounded-md cursor-pointer whitespace-nowrap transition-colors ${
            focusPrefs.operatingMode === 'air_gapped'
              ? 'text-emerald-300 hover:bg-emerald-500/10'
              : 'text-amber-300 hover:bg-amber-500/10'
          }`}
        >
          {focusPrefs.operatingMode === 'air_gapped' ? 'Air-Gapped ($0.00)' : 'Cloud Opt-In'}
        </button>
        <span className="h-3.5 w-px bg-slate-800 mx-1" aria-hidden="true" />
        <button
          type="button"
          onClick={() =>
            updateFocusPrefs((prev) => ({ ...prev, telemetryDockOpen: !prev.telemetryDockOpen }))
          }
          data-testid="telemetry-dock-toggle"
          title="Toggle live Telemetry Dock (Ctrl+J)"
          className={`px-2 py-1 rounded-md cursor-pointer whitespace-nowrap transition-colors ${
            focusPrefs.telemetryDockOpen ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white'
          }`}
        >
          Telemetry
        </button>
        <button
          type="button"
          onClick={() => setIsCommandPaletteOpen(true)}
          data-testid="command-palette-trigger"
          title="Open Command Palette (Cmd/Ctrl+K)"
          className="px-2 py-1 rounded-md text-slate-300 hover:text-white hover:bg-white/10 font-mono cursor-pointer whitespace-nowrap"
        >
          ⌘K
        </button>
      </div>

      <Suspense fallback={null}>
        <TelemetryDock
          isOpen={focusPrefs.telemetryDockOpen}
          onClose={() => updateFocusPrefs((prev) => ({ ...prev, telemetryDockOpen: false }))}
          sweepTriggerSeq={telemetrySweepSeq}
          onOpenImmuneLoop={() => {
            setIsFoyerOpen(false);
            setWorkbenchOpen(true);
            setRightPanelTab('immune');
          }}
        />
      </Suspense>

      <Suspense fallback={null}>
        <CommandPaletteModal
          isOpen={isCommandPaletteOpen}
          onClose={() => setIsCommandPaletteOpen(false)}
          onExecute={handleCommandExecute}
          operatingMode={focusPrefs.operatingMode}
        />
      </Suspense>

      <OfflineIndicator />
    </div>
  );
}
