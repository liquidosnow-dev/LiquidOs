export type TrainingType =
  | 'pipeline-dry-run'
  | 'adversarial-stress'
  | 'contract-parity'
  | 'prompt-to-action';

export type ExecutionMode =
  | 'single-pass'
  | 'sub-agent-dag'
  | 'atomic-sub-agent'
  | 'quantized-edge';

export type HarnessKind =
  | 'real-sandbox'
  | 'real-contract'
  | 'real-health'
  | 'scenario-sim';

export type BuildPosture = 'hosted-preview' | 'external-published';

export type PersistenceTarget =
  | 'local-and-server'
  | 'json-export'
  | 'firestore-optional';

export interface BuildVerificationTracker {
  baselineStartedAt: number;
  activeDayKeys: string[];
  totalVerifiedRuns: number;
  lastVerifiedAt: number | null;
  lastVitestScore: {
    passed: number;
    failed: number;
    total: number;
    recordedAt: number;
  } | null;
  lastLiveChecks: {
    healthOk: boolean;
    jsSandboxMs: number | null;
    jcsParityOk: boolean;
    checkedAt: number;
  } | null;
  buildPosture: BuildPosture;
  publishedTarget: string | null;
}

export interface PipelineStage {
  id: string;
  label: string;
  role: 'intake' | 'planner' | 'worker' | 'verifier' | 'gate';
  wave: number;
  harnessKind: HarnessKind;
  inputContract: string;
  outputContract: string;
  codeSnippet?: string;
}

export interface TrainingPipelineBlueprint {
  id: string;
  title: string;
  conceptPrompt: string;
  trainingType: TrainingType;
  executionMode: ExecutionMode;
  advisorNotes: string;
  stages: PipelineStage[];
  createdAt: number;
}

export interface StageExecutionTrace {
  stageId: string;
  label: string;
  wave: number;
  harnessKind: HarnessKind;
  status: 'passed' | 'failed' | 'simulated';
  durationMs: number;
  summary: string;
  liveDeltaNote: string;
}

export interface ScenarioRunResult {
  runId: string;
  pipelineId: string;
  pipelineTitle: string;
  trainingType: TrainingType;
  executionMode: ExecutionMode;
  accreditationStatus: 'live-accredited' | 'scenario-simulation';
  alignmentScore: number;
  totalDurationMs: number;
  stageTraces: StageExecutionTrace[];
  livePromotionChecklist: string[];
  executedAt: number;
}

export interface TrainingPersistenceBundle {
  version: 1;
  tracker: BuildVerificationTracker;
  pipelines: TrainingPipelineBlueprint[];
  runs: ScenarioRunResult[];
  preferredStorage: PersistenceTarget;
  firestoreEnabled: boolean;
  updatedAt: number;
}

export interface ExecutionModeProfile {
  id: ExecutionMode;
  label: string;
  shortDesc: string;
  concurrencyModel: string;
  computeBudget: string;
  fidelityNote: string;
}

export const EXECUTION_MODE_PROFILES: Record<ExecutionMode, ExecutionModeProfile> = {
  'single-pass': {
    id: 'single-pass',
    label: 'Single-Pass',
    shortDesc: 'Linear stage-by-stage execution with minimal orchestration overhead.',
    concurrencyModel: '1 sequential worker',
    computeBudget: 'Low latency · Direct prompt context',
    fidelityNote: 'Best for fast sanity checks before branching into multi-agent waves.',
  },
  'sub-agent-dag': {
    id: 'sub-agent-dag',
    label: 'Sub-Agent DAG',
    shortDesc: 'Dependency-ordered waves running independent branches concurrently.',
    concurrencyModel: 'Parallel wave fan-out',
    computeBudget: 'Moderate · Multi-branch merge gate',
    fidelityNote: 'Mirrors RecursiveEngine wave scheduling and merge conflict gates.',
  },
  'atomic-sub-agent': {
    id: 'atomic-sub-agent',
    label: 'Atomic Sub-Agent',
    shortDesc: 'Each stage isolates a single strict I/O contract with fail-closed assertions.',
    concurrencyModel: 'Isolated micro-agents per node',
    computeBudget: 'Scoped · Zero shared mutable state',
    fidelityNote: 'Highest transfer fidelity when promoting a prototype to live execution.',
  },
  'quantized-edge': {
    id: 'quantized-edge',
    label: 'Quantized Edge',
    shortDesc: 'Compact prompt & payload footprint modeled for LiteRT / mobile edge runtimes.',
    concurrencyModel: 'Bounded 2-stage edge pipeline',
    computeBudget: 'Ultra-compact · <= 4 KB context budget',
    fidelityNote: 'Surfaces prompt-truncation or schema drift risks before edge deployment.',
  },
};

export const TRAINING_TYPE_LABELS: Record<TrainingType, { label: string; summary: string }> = {
  'pipeline-dry-run': {
    label: 'Pipeline Dry-Run',
    summary: 'Trace an idea end-to-end across intake, transform, and verification gates.',
  },
  'adversarial-stress': {
    label: 'Adversarial Stress',
    summary: 'Probe sandbox breakout guards, XSS stripping, and malformed inputs.',
  },
  'contract-parity': {
    label: 'Contract Parity',
    summary: 'Validate RFC 8785 JCS canonicalization and SHA-256 parity across runtimes.',
  },
  'prompt-to-action': {
    label: 'Prompt-to-Action',
    summary: 'Test intent routing from natural language into deterministic workspace actions.',
  },
};

const STORAGE_KEY = 'liquidos_training_bundle_v1';

export function toCalendarDayKey(timestampMs: number): string {
  const d = new Date(timestampMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createInitialBuildTracker(now: number = Date.now()): BuildVerificationTracker {
  return {
    baselineStartedAt: now,
    activeDayKeys: [toCalendarDayKey(now)],
    totalVerifiedRuns: 0,
    lastVerifiedAt: null,
    lastVitestScore: null,
    lastLiveChecks: null,
    buildPosture: 'hosted-preview',
    publishedTarget: null,
  };
}

export function computeTestingDayStats(
  tracker: BuildVerificationTracker,
  now: number = Date.now()
): {
  calendarDaysElapsed: number;
  activeTestingDaysCount: number;
  currentStreakDays: number;
  isActiveToday: boolean;
} {
  const startDay = new Date(toCalendarDayKey(tracker.baselineStartedAt) + 'T00:00:00Z').getTime();
  const todayDay = new Date(toCalendarDayKey(now) + 'T00:00:00Z').getTime();
  const elapsed = Math.max(1, Math.floor((todayDay - startDay) / 86_400_000) + 1);
  const uniqueDays = Array.from(new Set(tracker.activeDayKeys)).sort();
  const todayKey = toCalendarDayKey(now);
  const isActiveToday = uniqueDays.includes(todayKey);

  let streak = 0;
  let cursorMs = todayDay;
  const daySet = new Set(uniqueDays);
  if (!daySet.has(toCalendarDayKey(cursorMs))) {
    cursorMs -= 86_400_000;
  }
  while (daySet.has(toCalendarDayKey(cursorMs))) {
    streak += 1;
    cursorMs -= 86_400_000;
  }

  return {
    calendarDaysElapsed: elapsed,
    activeTestingDaysCount: Math.max(1, uniqueDays.length),
    currentStreakDays: streak,
    isActiveToday,
  };
}

export function recordVerificationRun(
  tracker: BuildVerificationTracker,
  update: {
    vitestScore?: { passed: number; failed: number; total: number };
    liveChecks?: { healthOk: boolean; jsSandboxMs: number | null; jcsParityOk: boolean };
    incrementRuns?: boolean;
  },
  now: number = Date.now()
): BuildVerificationTracker {
  const todayKey = toCalendarDayKey(now);
  const nextDays = tracker.activeDayKeys.includes(todayKey)
    ? tracker.activeDayKeys
    : [...tracker.activeDayKeys, todayKey];

  return {
    ...tracker,
    activeDayKeys: nextDays,
    totalVerifiedRuns:
      update.incrementRuns === false ? tracker.totalVerifiedRuns : tracker.totalVerifiedRuns + 1,
    lastVerifiedAt: now,
    lastVitestScore: update.vitestScore
      ? { ...update.vitestScore, recordedAt: now }
      : tracker.lastVitestScore,
    lastLiveChecks: update.liveChecks
      ? { ...update.liveChecks, checkedAt: now }
      : tracker.lastLiveChecks,
  };
}

export function createPresetPipelines(): TrainingPipelineBlueprint[] {
  const now = Date.now();
  return [
    {
      id: 'pipe_subagent_dag',
      title: 'Atomic Sub-Agent Verification Flow',
      conceptPrompt:
        'Take an architectural proposal, split contract checks and sandbox code validation into parallel atomic sub-agents, and block promotion unless both gates pass.',
      trainingType: 'pipeline-dry-run',
      executionMode: 'atomic-sub-agent',
      advisorNotes:
        'Parallelizes Wave 2 sandbox execution and RFC 8785 JCS contract validation so neither sub-agent shares mutable state before the Wave 3 gate.',
      createdAt: now,
      stages: [
        {
          id: 'st_intake',
          label: 'Concept & Scope Intake',
          role: 'intake',
          wave: 1,
          harnessKind: 'real-health',
          inputContract: 'Plain-language concept specification',
          outputContract: 'Validated runtime health & normalized intent',
        },
        {
          id: 'st_sandbox_worker',
          label: 'Isolated Sandbox Sub-Agent',
          role: 'worker',
          wave: 2,
          harnessKind: 'real-sandbox',
          inputContract: 'Bounded JS transform payload',
          outputContract: 'Deterministic stdout + zero breakout',
          codeSnippet:
            'const scores = [98, 99, 100]; console.log(JSON.stringify({ avg: scores.reduce((a,b)=>a+b,0)/scores.length, ok: true }));',
        },
        {
          id: 'st_contract_verifier',
          label: 'JCS Contract Parity Verifier',
          role: 'verifier',
          wave: 2,
          harnessKind: 'real-contract',
          inputContract: 'Candidate JSON evidence envelope',
          outputContract: 'Cross-runtime SHA-256 parity match',
        },
        {
          id: 'st_branch_sim',
          label: 'Scenario Policy Branch Check',
          role: 'gate',
          wave: 3,
          harnessKind: 'scenario-sim',
          inputContract: 'Wave 2 diagnostics bundle',
          outputContract: 'Pre-live promotion verdict & delta notes',
        },
      ],
    },
    {
      id: 'pipe_adversarial_stress',
      title: 'Adversarial Containment & Breakout Suite',
      conceptPrompt:
        'Probe whether untrusted code attempts to read host files or exceed execution timeouts while checking health responsiveness.',
      trainingType: 'adversarial-stress',
      executionMode: 'sub-agent-dag',
      advisorNotes:
        'Tests negative security boundaries directly in node:vm so breakout attempts fail closed before any downstream step triggers.',
      createdAt: now - 60_000,
      stages: [
        {
          id: 'st_adv_health',
          label: 'Baseline Server Liveness',
          role: 'intake',
          wave: 1,
          harnessKind: 'real-health',
          inputContract: 'GET /api/health probe',
          outputContract: '200 OK runtime availability',
        },
        {
          id: 'st_adv_fs_probe',
          label: 'VM Containment Guard Check',
          role: 'verifier',
          wave: 2,
          harnessKind: 'real-sandbox',
          inputContract: 'Blocked fs access probe inside node:vm',
          outputContract: 'Safe arithmetic passes; require() unavailable',
          codeSnippet:
            'const blocked = typeof require === "undefined"; console.log(JSON.stringify({ isolated: blocked }));',
        },
        {
          id: 'st_adv_gate',
          label: 'Threat Matrix Scenario Summary',
          role: 'gate',
          wave: 3,
          harnessKind: 'scenario-sim',
          inputContract: 'Containment probe metrics',
          outputContract: 'Risk readiness classification',
        },
      ],
    },
    {
      id: 'pipe_quantized_edge',
      title: 'Quantized Edge Compact Classifier',
      conceptPrompt:
        'Simulate a low-footprint 2-stage edge workflow targeting strict payload size and latency budgets before shipping to LiteRT-LM.',
      trainingType: 'prompt-to-action',
      executionMode: 'quantized-edge',
      advisorNotes:
        'Strips verbose intermediate transcripts down to compact JSON keys (<4 KB) so mobile/edge models execute deterministically.',
      createdAt: now - 120_000,
      stages: [
        {
          id: 'st_q_compact',
          label: 'Compact Token Envelope Builder',
          role: 'planner',
          wave: 1,
          harnessKind: 'real-sandbox',
          inputContract: 'Prompt text (< 512 tokens)',
          outputContract: 'Trimmed intent JSON packet',
          codeSnippet:
            'const packet = { route: "edge_fast", tokensEst: 184, quantized: true }; console.log(JSON.stringify(packet));',
        },
        {
          id: 'st_q_sim',
          label: 'Edge Quantization Scenario Pass',
          role: 'gate',
          wave: 2,
          harnessKind: 'scenario-sim',
          inputContract: 'Compact packet & latency ceiling',
          outputContract: 'Simulated quantization fidelity & swap notes',
        },
      ],
    },
  ];
}

export function getExecutionModeProfile(mode: ExecutionMode): ExecutionModeProfile {
  return EXECUTION_MODE_PROFILES[mode];
}

export function buildTrainingAdvisorSystemPrompt(
  trainingType: TrainingType,
  executionMode: ExecutionMode
): string {
  const modeProfile = EXECUTION_MODE_PROFILES[executionMode];
  return [
    'You are the LiquidOS Training Advisor AI inside the Concept Training & Scenario Suite.',
    `Active Training Type: ${trainingType} (${TRAINING_TYPE_LABELS[trainingType].summary})`,
    `Selected Execution Mode: ${modeProfile.label} — ${modeProfile.shortDesc} (${modeProfile.concurrencyModel})`,
    'Your job is to listen to the developer concept, explain architectural trade-offs concisely, and map it into an executable test pipeline.',
    'Always clearly distinguish real sandbox/contract checks from simulated scenario steps—never claim a scenario simulation is live-accredited.',
    'Include a fenced JSON block tagged ```training-pipeline with this exact shape:',
    '```training-pipeline',
    '{',
    '  "title": "Short pipeline name",',
    '  "advisorNotes": "1-2 sentences explaining wave structure and live promotion gaps",',
    '  "stages": [',
    '    {',
    '      "id": "stage_1",',
    '      "label": "Human stage title",',
    '      "role": "intake|planner|worker|verifier|gate",',
    '      "wave": 1,',
    '      "harnessKind": "real-health|real-sandbox|real-contract|scenario-sim",',
    '      "inputContract": "Expected input",',
    '      "outputContract": "Expected output",',
    '      "codeSnippet": "Optional safe JS snippet when harnessKind is real-sandbox"',
    '    }',
    '  ]',
    '}',
    '```',
  ].join('\n');
}

function buildDeterministicPipelineFromConcept(
  conceptPrompt: string,
  trainingType: TrainingType,
  executionMode: ExecutionMode
): TrainingPipelineBlueprint {
  const cleanPrompt = conceptPrompt.trim() || 'Validate multi-step workflow concept';
  const shortTitle =
    cleanPrompt.length > 48 ? `${cleanPrompt.slice(0, 45).trim()}...` : cleanPrompt;
  const isParallel = executionMode === 'sub-agent-dag' || executionMode === 'atomic-sub-agent';
  const isQuantized = executionMode === 'quantized-edge';

  const stages: PipelineStage[] = [
    {
      id: `st_${Date.now().toString(36)}_1`,
      label: isQuantized ? 'Compact Concept Intake' : 'Runtime Health & Concept Intake',
      role: 'intake',
      wave: 1,
      harnessKind: 'real-health',
      inputContract: `Concept brief (${executionMode})`,
      outputContract: 'Verified runtime availability & normalized scope',
    },
    {
      id: `st_${Date.now().toString(36)}_2`,
      label:
        executionMode === 'atomic-sub-agent'
          ? 'Atomic Worker Sub-Agent (Sandbox)'
          : isQuantized
          ? 'Quantized Budget Transform'
          : 'Core Logic Sandbox Probe',
      role: 'worker',
      wave: 2,
      harnessKind: 'real-sandbox',
      inputContract: 'Concept transform constraints',
      outputContract: 'Deterministic sandbox output & timing',
      codeSnippet: `const mode = ${JSON.stringify(executionMode)}; const ok = true; console.log(JSON.stringify({ mode, ok, latencyTargetMs: ${isQuantized ? 120 : 400} }));`,
    },
  ];

  if (trainingType === 'contract-parity' || isParallel) {
    stages.push({
      id: `st_${Date.now().toString(36)}_3`,
      label: 'RFC 8785 Contract Parity Verifier',
      role: 'verifier',
      wave: isParallel ? 2 : 3,
      harnessKind: 'real-contract',
      inputContract: 'Normalized stage payload',
      outputContract: 'Cross-runtime SHA-256 parity confirmation',
    });
  }

  stages.push({
    id: `st_${Date.now().toString(36)}_4`,
    label: isQuantized
      ? 'Quantized Edge Scenario Gate'
      : 'Scenario Alignment & Promotion Gate',
    role: 'gate',
    wave: isParallel ? 3 : stages.length + 1,
    harnessKind: 'scenario-sim',
    inputContract: 'Aggregated worker + parity outputs',
    outputContract: 'Alignment score & pre-live checklist',
  });

  return {
    id: `pipe_${Date.now().toString(36)}`,
    title: shortTitle,
    conceptPrompt: cleanPrompt,
    trainingType,
    executionMode,
    advisorNotes: `Mapped "${shortTitle}" under ${EXECUTION_MODE_PROFILES[executionMode].label} (${EXECUTION_MODE_PROFILES[executionMode].concurrencyModel}). Real health, sandbox, and contract stages execute live; the final promotion gate runs as an explicit non-accredited scenario simulation.`,
    stages,
    createdAt: Date.now(),
  };
}

export function parseTrainingAdvisorResponse(
  rawText: string,
  conceptPrompt: string,
  trainingType: TrainingType,
  executionMode: ExecutionMode
): {
  replyMarkdown: string;
  pipeline: TrainingPipelineBlueprint;
} {
  const fence = rawText.match(/```training-pipeline\s*([\s\S]*?)```/i);
  if (fence && fence[1]) {
    try {
      const parsed = JSON.parse(fence[1].trim());
      if (Array.isArray(parsed.stages) && parsed.stages.length > 0) {
        const cleanProse = rawText.replace(fence[0], '').trim();
        const normalizedStages: PipelineStage[] = parsed.stages
          .slice(0, 8)
          .map((s: any, idx: number): PipelineStage => {
            const hk: HarnessKind =
              s?.harnessKind === 'real-health' ||
              s?.harnessKind === 'real-sandbox' ||
              s?.harnessKind === 'real-contract' ||
              s?.harnessKind === 'scenario-sim'
                ? s.harnessKind
                : 'scenario-sim';
            const role: PipelineStage['role'] =
              s?.role === 'intake' ||
              s?.role === 'planner' ||
              s?.role === 'worker' ||
              s?.role === 'verifier' ||
              s?.role === 'gate'
                ? s.role
                : idx === 0
                ? 'intake'
                : 'worker';
            return {
              id: typeof s?.id === 'string' && s.id.trim() ? s.id.trim() : `st_${idx + 1}`,
              label: typeof s?.label === 'string' && s.label.trim() ? s.label.trim() : `Stage ${idx + 1}`,
              role,
              wave: typeof s?.wave === 'number' && s.wave >= 1 ? Math.round(s.wave) : idx + 1,
              harnessKind: hk,
              inputContract: String(s?.inputContract || 'Stage input'),
              outputContract: String(s?.outputContract || 'Stage output'),
              codeSnippet: typeof s?.codeSnippet === 'string' ? s.codeSnippet : undefined,
            };
          });

        const pipeline: TrainingPipelineBlueprint = {
          id: `pipe_${Date.now().toString(36)}`,
          title:
            typeof parsed.title === 'string' && parsed.title.trim()
              ? parsed.title.trim()
              : conceptPrompt.slice(0, 48),
          conceptPrompt,
          trainingType,
          executionMode,
          advisorNotes:
            typeof parsed.advisorNotes === 'string' && parsed.advisorNotes.trim()
              ? parsed.advisorNotes.trim()
              : EXECUTION_MODE_PROFILES[executionMode].fidelityNote,
          stages: normalizedStages,
          createdAt: Date.now(),
        };

        return {
          replyMarkdown: cleanProse || pipeline.advisorNotes,
          pipeline,
        };
      }
    } catch {
      // Fallback cleanly when advisor JSON block cannot be parsed
    }
  }

  const fallbackPipeline = buildDeterministicPipelineFromConcept(
    conceptPrompt,
    trainingType,
    executionMode
  );
  const cleanProse = rawText.trim();
  return {
    replyMarkdown:
      cleanProse && !cleanProse.includes('Codex synthesized')
        ? cleanProse
        : fallbackPipeline.advisorNotes,
    pipeline: fallbackPipeline,
  };
}

export function computeLiveAlignmentSummary(
  traces: StageExecutionTrace[],
  executionMode: ExecutionMode
): {
  accreditationStatus: 'live-accredited' | 'scenario-simulation';
  alignmentScore: number;
  livePromotionChecklist: string[];
} {
  if (traces.length === 0) {
    return {
      accreditationStatus: 'scenario-simulation',
      alignmentScore: 0,
      livePromotionChecklist: ['Execute at least one pipeline stage to measure live alignment.'],
    };
  }

  const realPassed = traces.filter(
    (t) => t.harnessKind !== 'scenario-sim' && t.status === 'passed'
  ).length;
  const failed = traces.filter((t) => t.status === 'failed').length;
  const simulated = traces.filter((t) => t.harnessKind === 'scenario-sim' || t.status === 'simulated').length;

  const accreditationStatus: 'live-accredited' | 'scenario-simulation' =
    simulated === 0 && failed === 0 ? 'live-accredited' : 'scenario-simulation';

  // Deterministic formula grounded in real harness ratio minus failures
  const realRatio = realPassed / traces.length;
  const simPartialCredit = (simulated / traces.length) * 0.65;
  const modeBonus = executionMode === 'atomic-sub-agent' ? 0.05 : 0;
  const rawScore = Math.round(
    Math.max(0, Math.min(100, (realRatio + simPartialCredit + modeBonus) * 100 - failed * 25))
  );

  const checklist: string[] = [];
  if (failed > 0) {
    checklist.push(`Resolve ${failed} failed stage assertion(s) before promoting to live.`);
  }
  if (simulated > 0) {
    checklist.push(
      `Replace ${simulated} scenario-simulated gate(s) with authenticated production bindings when publishing externally.`
    );
  }
  if (executionMode === 'quantized-edge') {
    checklist.push('Verify target LiteRT-LM context envelope (<= 4 KB) on device hardware.');
  }
  if (checklist.length === 0) {
    checklist.push('All stages executed against real harnesses and passed without simulation stubs.');
  }

  return {
    accreditationStatus,
    alignmentScore: rawScore,
    livePromotionChecklist: checklist,
  };
}

export function createInitialTrainingBundle(now: number = Date.now()): TrainingPersistenceBundle {
  return {
    version: 1,
    tracker: createInitialBuildTracker(now),
    pipelines: createPresetPipelines(),
    runs: [],
    preferredStorage: 'local-and-server',
    firestoreEnabled: false,
    updatedAt: now,
  };
}

export function loadBundleFromLocalStorage(): TrainingPersistenceBundle | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TrainingPersistenceBundle;
    if (!parsed || parsed.version !== 1 || !parsed.tracker || !Array.isArray(parsed.pipelines)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveBundleToLocalStorage(bundle: TrainingPersistenceBundle): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bundle));
    return true;
  } catch {
    return false;
  }
}

export function isFirebaseClientConfigured(): boolean {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env || {};
  return Boolean(
    env.VITE_FIREBASE_PROJECT_ID?.trim() &&
      env.VITE_FIREBASE_API_KEY?.trim() &&
      env.VITE_FIREBASE_APP_ID?.trim()
  );
}

export async function saveBundleToFirestoreIfEnabled(
  bundle: TrainingPersistenceBundle
): Promise<{ ok: boolean; detail: string }> {
  if (!isFirebaseClientConfigured()) {
    return {
      ok: false,
      detail: 'Firestore client keys (VITE_FIREBASE_*) are not configured in this build.',
    };
  }
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env || {};
    const { initializeApp, getApps } = await import('firebase/app');
    const { getFirestore, doc, setDoc } = await import('firebase/firestore');

    const config = {
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: env.VITE_FIREBASE_PROJECT_ID,
      storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
      appId: env.VITE_FIREBASE_APP_ID,
    };

    const app = getApps().length > 0 ? getApps()[0] : initializeApp(config);
    const dbId = env.VITE_FIREBASE_FIRESTORE_DATABASE_ID?.trim();
    const db = dbId ? getFirestore(app, dbId) : getFirestore(app);
    await setDoc(doc(db, 'training_suites', 'workspace_primary'), {
      updatedAt: bundle.updatedAt,
      tracker: bundle.tracker,
      pipelinesCount: bundle.pipelines.length,
      recentRun: bundle.runs[0] || null,
    });
    return { ok: true, detail: 'Synced snapshot to Firestore training_suites.' };
  } catch (err: any) {
    return {
      ok: false,
      detail: err?.message || 'Firestore sync requires authenticated rules or active permissions.',
    };
  }
}
