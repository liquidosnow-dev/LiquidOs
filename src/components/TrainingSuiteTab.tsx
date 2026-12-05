import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cloud,
  Cpu,
  Download,
  Gauge,
  HardDrive,
  Layers,
  MessageSquare,
  Mic,
  MicOff,
  Play,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { ModelOption } from '../types';
import { OperatorChatDock } from './OperatorChatDock';
import {
  buildTrainingAdvisorSystemPrompt,
  computeLiveAlignmentSummary,
  EXECUTION_MODE_PROFILES,
  ExecutionMode,
  HarnessKind,
  parseTrainingAdvisorResponse,
  PersistenceTarget,
  PipelineStage,
  ScenarioRunResult,
  StageExecutionTrace,
  TRAINING_TYPE_LABELS,
  TrainingPersistenceBundle,
  TrainingPipelineBlueprint,
  TrainingType,
} from '../utils/trainingSuite';

interface AdvisorMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: number;
}

interface LiveBenchmarkEntry {
  name: string;
  requests: number;
  passed: number;
  rps: number;
  p50Ms: number;
  p95Ms: number;
  note: string;
}

interface TrainingSuiteTabProps {
  mode: 'training' | 'benchmarks';
  selectedModel: ModelOption;
  bundle: TrainingPersistenceBundle;
  onUpdateBundle: (updater: (prev: TrainingPersistenceBundle) => TrainingPersistenceBundle) => void;
  onChangePersistenceTarget: (target: PersistenceTarget) => void;
  onToggleFirestore: () => Promise<{ ok: boolean; detail: string }>;
  onRecordLiveCheck: (checks: {
    healthOk: boolean;
    jsSandboxMs: number | null;
    jcsParityOk: boolean;
  }) => void;
  onExportJson: () => void;
  onImportJson: (raw: string) => { ok: boolean; error?: string };
}

export const TrainingSuiteTab: React.FC<TrainingSuiteTabProps> = ({
  mode,
  selectedModel,
  bundle,
  onUpdateBundle,
  onChangePersistenceTarget,
  onToggleFirestore,
  onRecordLiveCheck,
  onExportJson,
  onImportJson,
}) => {
  const [selectedPipelineId, setSelectedPipelineId] = useState<string>(
    bundle.pipelines[0]?.id || ''
  );
  const activePipeline = useMemo(
    () =>
      bundle.pipelines.find((p) => p.id === selectedPipelineId) ||
      bundle.pipelines[0] ||
      null,
    [bundle.pipelines, selectedPipelineId]
  );

  const [trainingType, setTrainingType] = useState<TrainingType>(
    activePipeline?.trainingType || 'pipeline-dry-run'
  );
  const [executionMode, setExecutionMode] = useState<ExecutionMode>(
    activePipeline?.executionMode || 'atomic-sub-agent'
  );

  const [advisorInput, setAdvisorInput] = useState('');
  const [isAdvisorThinking, setIsAdvisorThinking] = useState(false);
  const [advisorMessages, setAdvisorMessages] = useState<AdvisorMessage[]>([
    {
      id: 'adv_welcome',
      sender: 'assistant',
      text: 'Describe any workflow, sub-agent topology, or concept in plain English. I will map it into waves, run real sandbox/contract harnesses where applicable, and highlight what still requires simulation before going live.',
      timestamp: Date.now(),
    },
  ]);
  const [isRunningScenario, setIsRunningScenario] = useState(false);
  const [activeRunResult, setActiveRunResult] = useState<ScenarioRunResult | null>(
    bundle.runs[0] || null
  );
  const [storageFeedback, setStorageFeedback] = useState<string | null>(null);
  const [isOperatorChatOpen, setIsOperatorChatOpen] = useState<boolean>(false);
  const [isListeningVoice, setIsListeningVoice] = useState(false);
  const recognitionRef = useRef<any>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Live Benchmark runner state
  const [isRunningBench, setIsRunningBench] = useState(false);
  const [benchResults, setBenchResults] = useState<LiveBenchmarkEntry[]>([]);
  const [chaosSeed, setChaosSeed] = useState<number>(1337);
  const [chaosIterations, setChaosIterations] = useState<number>(1);
  const [chaosReport, setChaosReport] = useState<{
    contract: string;
    seed: number;
    iterations: number;
    durationMs: number;
    verdict: 'PASS' | 'FAIL';
    totalScenarios: number;
    passedScenarios: number;
    failedScenarios: number;
    secretLeakDetected: boolean;
    scenarios: Array<{
      id: string;
      domain: string;
      name: string;
      iteration: number;
      expectedBoundary: string;
      observedResult: string;
      failClosed: boolean;
      passed: boolean;
      durationMs: number;
    }>;
  } | null>(null);
  const [chaosError, setChaosError] = useState<string | null>(null);

  const handleSelectPipeline = (pipe: TrainingPipelineBlueprint) => {
    setSelectedPipelineId(pipe.id);
    setTrainingType(pipe.trainingType);
    setExecutionMode(pipe.executionMode);
  };

  const handleToggleVoice = () => {
    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setStorageFeedback('Voice dictation is unavailable in this browser context.');
      return;
    }
    if (isListeningVoice && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListeningVoice(false);
      return;
    }
    const rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.onresult = (event: any) => {
      const transcript = event?.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setAdvisorInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
      setIsListeningVoice(false);
    };
    rec.onerror = () => setIsListeningVoice(false);
    rec.onend = () => setIsListeningVoice(false);
    recognitionRef.current = rec;
    setIsListeningVoice(true);
    rec.start();
  };

  const handleAskAdvisor = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const prompt = advisorInput.trim();
    if (!prompt || isAdvisorThinking) return;

    const userMsg: AdvisorMessage = {
      id: `u_${Date.now().toString(36)}`,
      sender: 'user',
      text: prompt,
      timestamp: Date.now(),
    };
    setAdvisorMessages((prev) => [...prev, userMsg]);
    setAdvisorInput('');
    setIsAdvisorThinking(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: selectedModel.id,
          systemInstruction: buildTrainingAdvisorSystemPrompt(trainingType, executionMode),
          messages: [
            ...advisorMessages.slice(-4).map((m) => ({
              id: m.id,
              sender: m.sender,
              content: m.text,
              timestamp: m.timestamp,
            })),
            { id: userMsg.id, sender: 'user', content: prompt, timestamp: userMsg.timestamp },
          ],
        }),
      });
      const data = await res.json().catch(() => null);
      const replyRaw = typeof data?.text === 'string' ? data.text : '';
      const mapped = parseTrainingAdvisorResponse(
        replyRaw,
        prompt,
        trainingType,
        executionMode
      );

      onUpdateBundle((prev) => ({
        ...prev,
        pipelines: [mapped.pipeline, ...prev.pipelines].slice(0, 20),
        updatedAt: Date.now(),
      }));
      setSelectedPipelineId(mapped.pipeline.id);
      setAdvisorMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now().toString(36)}`,
          sender: 'assistant',
          text: mapped.replyMarkdown,
          timestamp: Date.now(),
        },
      ]);
    } catch {
      const mapped = parseTrainingAdvisorResponse('', prompt, trainingType, executionMode);
      onUpdateBundle((prev) => ({
        ...prev,
        pipelines: [mapped.pipeline, ...prev.pipelines].slice(0, 20),
        updatedAt: Date.now(),
      }));
      setSelectedPipelineId(mapped.pipeline.id);
      setAdvisorMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now().toString(36)}`,
          sender: 'assistant',
          text: mapped.replyMarkdown,
          timestamp: Date.now(),
        },
      ]);
    } finally {
      setIsAdvisorThinking(false);
    }
  };

  const executeSingleStage = async (
    stage: PipelineStage,
    execMode: ExecutionMode
  ): Promise<StageExecutionTrace> => {
    const t0 = performance.now();

    if (stage.harnessKind === 'real-health') {
      try {
        const res = await fetch('/api/health');
        const json = await res.json();
        const dt = Math.round(performance.now() - t0);
        return {
          stageId: stage.id,
          label: stage.label,
          wave: stage.wave,
          harnessKind: stage.harnessKind,
          status: res.ok && json?.status === 'ok' ? 'passed' : 'failed',
          durationMs: dt,
          summary: res.ok
            ? `Server health OK (Gemini configured: ${Boolean(json?.geminiKeyConfigured)})`
            : `Health returned HTTP ${res.status}`,
          liveDeltaNote: 'Real HTTP endpoint verified directly.',
        };
      } catch (err: any) {
        return {
          stageId: stage.id,
          label: stage.label,
          wave: stage.wave,
          harnessKind: stage.harnessKind,
          status: 'failed',
          durationMs: Math.round(performance.now() - t0),
          summary: err?.message || 'Health endpoint unreachable',
          liveDeltaNote: 'Fix server connectivity before promoting.',
        };
      }
    }

    if (stage.harnessKind === 'real-sandbox') {
      try {
        const snippet =
          stage.codeSnippet ||
          `console.log(JSON.stringify({ stage: ${JSON.stringify(stage.label)}, mode: ${JSON.stringify(execMode)}, ok: true }));`;
        const res = await fetch('/api/tools/execute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ language: 'javascript', code: snippet }),
        });
        const json = await res.json();
        const dt = Math.round(performance.now() - t0);
        return {
          stageId: stage.id,
          label: stage.label,
          wave: stage.wave,
          harnessKind: stage.harnessKind,
          status: res.ok && json?.success ? 'passed' : 'failed',
          durationMs: dt,
          summary: json?.success
            ? `node:vm output: ${String(json.result || '').slice(0, 120)}`
            : `Sandbox error: ${json?.error || res.status}`,
          liveDeltaNote: 'Executed inside real node:vm isolated sandbox.',
        };
      } catch (err: any) {
        return {
          stageId: stage.id,
          label: stage.label,
          wave: stage.wave,
          harnessKind: stage.harnessKind,
          status: 'failed',
          durationMs: Math.round(performance.now() - t0),
          summary: err?.message || 'Sandbox execution failed',
          liveDeltaNote: 'Verify /api/tools/execute endpoint.',
        };
      }
    }

    if (stage.harnessKind === 'real-contract') {
      try {
        const samplePayload = JSON.stringify({
          stage: stage.label,
          mode: execMode,
          timestamp: 1700000000,
          metrics: [1, 2, 3],
        });
        const res = await fetch('/api/contract/canonicalize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rawText: samplePayload }),
        });
        const json = await res.json();
        const dt = Math.round(performance.now() - t0);
        return {
          stageId: stage.id,
          label: stage.label,
          wave: stage.wave,
          harnessKind: stage.harnessKind,
          status: res.ok && json?.parity === true ? 'passed' : 'failed',
          durationMs: dt,
          summary: json?.parity
            ? `RFC 8785 TS/Python parity matched (${String(json?.ts?.sha256 || '').slice(0, 14)}...)`
            : 'Canonical parity mismatch',
          liveDeltaNote: 'Verified real TS + Python cross-runtime digest parity.',
        };
      } catch (err: any) {
        return {
          stageId: stage.id,
          label: stage.label,
          wave: stage.wave,
          harnessKind: stage.harnessKind,
          status: 'failed',
          durationMs: Math.round(performance.now() - t0),
          summary: err?.message || 'Contract parity call failed',
          liveDeltaNote: 'Verify Python + Node JCS runtime availability.',
        };
      }
    }

    // Explicit non-accredited scenario simulation stage
    await new Promise((r) => setTimeout(r, execMode === 'quantized-edge' ? 35 : 70));
    const dt = Math.round(performance.now() - t0);
    return {
      stageId: stage.id,
      label: stage.label,
      wave: stage.wave,
      harnessKind: 'scenario-sim',
      status: 'simulated',
      durationMs: dt,
      summary: `Simulated ${EXECUTION_MODE_PROFILES[execMode].label} branch (${stage.outputContract})`,
      liveDeltaNote: 'Scenario simulation only — swap with live auth/channel gate before production.',
    };
  };

  const handleRunScenario = async () => {
    if (!activePipeline || isRunningScenario) return;
    setIsRunningScenario(true);
    const totalStart = performance.now();

    try {
      const stages = activePipeline.stages;
      const wavesMap = new Map<number, PipelineStage[]>();
      for (const st of stages) {
        const w = st.wave || 1;
        const arr = wavesMap.get(w) || [];
        arr.push(st);
        wavesMap.set(w, arr);
      }
      const sortedWaves = Array.from(wavesMap.keys()).sort((a, b) => a - b);
      const traces: StageExecutionTrace[] = [];

      const runParallel =
        executionMode === 'sub-agent-dag' || executionMode === 'atomic-sub-agent';

      for (const w of sortedWaves) {
        const waveStages = wavesMap.get(w) || [];
        if (runParallel && waveStages.length > 1) {
          const waveTraces = await Promise.all(
            waveStages.map((s) => executeSingleStage(s, executionMode))
          );
          traces.push(...waveTraces);
        } else {
          for (const s of waveStages) {
            traces.push(await executeSingleStage(s, executionMode));
          }
        }
      }

      const alignment = computeLiveAlignmentSummary(traces, executionMode);
      const runResult: ScenarioRunResult = {
        runId: `run_${Date.now().toString(36)}`,
        pipelineId: activePipeline.id,
        pipelineTitle: activePipeline.title,
        trainingType,
        executionMode,
        accreditationStatus: alignment.accreditationStatus,
        alignmentScore: alignment.alignmentScore,
        totalDurationMs: Math.round(performance.now() - totalStart),
        stageTraces: traces,
        livePromotionChecklist: alignment.livePromotionChecklist,
        executedAt: Date.now(),
      };

      setActiveRunResult(runResult);
      onUpdateBundle((prev) => ({
        ...prev,
        runs: [runResult, ...prev.runs].slice(0, 30),
        updatedAt: Date.now(),
      }));

      const healthTrace = traces.find((t) => t.harnessKind === 'real-health');
      const sandboxTrace = traces.find((t) => t.harnessKind === 'real-sandbox');
      const contractTrace = traces.find((t) => t.harnessKind === 'real-contract');
      if (healthTrace || sandboxTrace || contractTrace) {
        onRecordLiveCheck({
          healthOk: healthTrace ? healthTrace.status === 'passed' : true,
          jsSandboxMs: sandboxTrace ? sandboxTrace.durationMs : null,
          jcsParityOk: contractTrace ? contractTrace.status === 'passed' : false,
        });
      }
    } finally {
      setIsRunningScenario(false);
    }
  };

  const updateActivePipelineStages = (updater: (stages: PipelineStage[]) => PipelineStage[]) => {
    if (!activePipeline) return;
    onUpdateBundle((prev) => ({
      ...prev,
      pipelines: prev.pipelines.map((p) =>
        p.id === activePipeline.id
          ? { ...p, trainingType, executionMode, stages: updater(p.stages) }
          : p
      ),
      updatedAt: Date.now(),
    }));
  };

  const handleRunLiveBenchmarks = async () => {
    setIsRunningBench(true);
    setChaosError(null);
    const results: LiveBenchmarkEntry[] = [];

    const measure = async (
      name: string,
      requests: number,
      concurrency: number,
      fn: (idx: number) => Promise<boolean>,
      note: string
    ) => {
      const lat: number[] = [];
      let passed = 0;
      let cursor = 0;
      const t0 = performance.now();
      await Promise.all(
        Array.from({ length: concurrency }, async () => {
          while (true) {
            const idx = cursor++;
            if (idx >= requests) return;
            const s = performance.now();
            try {
              const ok = await fn(idx);
              lat.push(performance.now() - s);
              if (ok) passed++;
            } catch {
              lat.push(performance.now() - s);
            }
          }
        })
      );
      const totalMs = Math.max(1, performance.now() - t0);
      lat.sort((a, b) => a - b);
      results.push({
        name,
        requests,
        passed,
        rps: Math.round((requests / totalMs) * 1000),
        p50Ms: Number((lat[Math.floor(lat.length * 0.5)] || 0).toFixed(1)),
        p95Ms: Number((lat[Math.floor(lat.length * 0.95)] || 0).toFixed(1)),
        note,
      });
    };

    try {
      await measure(
        'Server Health Endpoint Burst',
        25,
        10,
        async () => {
          const r = await fetch('/api/health');
          return r.ok;
        },
        'GET /api/health concurrent liveness'
      );

      await measure(
        'Isolated node:vm Sandbox Burst',
        12,
        4,
        async (i) => {
          const r = await fetch('/api/tools/execute', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              language: 'javascript',
              code: `let sum = 0; for (let k = 0; k < 2000; k++) sum += k; console.log(sum + ${i});`,
            }),
          });
          const j = await r.json();
          return Boolean(r.ok && j?.success);
        },
        'POST /api/tools/execute JS VM'
      );

      await measure(
        'Python 3 (-I) Subprocess Burst',
        6,
        2,
        async (i) => {
          const r = await fetch('/api/tools/execute', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              language: 'python',
              code: `print(sum(range(100)) + ${i})`,
            }),
          });
          const j = await r.json();
          return Boolean(r.ok && j?.success && j?.runtime === 'python3');
        },
        'POST /api/tools/execute python3 -I isolation'
      );

      await measure(
        'SSRF Fail-Closed Rejection Probe',
        8,
        4,
        async (i) => {
          const targets = [
            'http://127.0.0.1:3000/api/health',
            'http://169.254.169.254/latest/meta-data/',
            'file:///etc/passwd',
            'http://localhost:8080/internal',
          ];
          const r = await fetch('/api/tools/fetch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: targets[i % targets.length] }),
          });
          return r.status === 400;
        },
        'POST /api/tools/fetch SSRF & loopback denial (HTTP 400)'
      );

      await measure(
        'RFC 8785 JCS Cross-Runtime Parity',
        5,
        2,
        async (i) => {
          const r = await fetch('/api/contract/canonicalize', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              rawText: JSON.stringify({ z: i, a: { verified: true, items: [3, 2, 1] } }),
            }),
          });
          const j = await r.json();
          return Boolean(r.ok && j?.parity === true);
        },
        'POST /api/contract/canonicalize (TS + Python)'
      );

      const chaosRes = await fetch('/api/benchmarks/industry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          seed: chaosSeed,
          iterations: chaosIterations,
          timeoutMs: 20000,
          includePython: true,
        }),
      });
      const chaosJson = await chaosRes.json().catch(() => null);
      if (chaosRes.ok && chaosJson?.report) {
        setChaosReport(chaosJson.report);
      } else {
        setChaosError(chaosJson?.error || 'Failed to execute seeded chaos suite');
      }

      setBenchResults(results);
      const h = results[0];
      const vm = results[1];
      const jcs = results[4];
      onRecordLiveCheck({
        healthOk: Boolean(h && h.passed === h.requests),
        jsSandboxMs: vm ? vm.p50Ms : null,
        jcsParityOk: Boolean(jcs && jcs.passed === jcs.requests),
      });
    } finally {
      setIsRunningBench(false);
    }
  };

  const handleDownloadChaosReceipt = () => {
    if (!chaosReport) return;
    const blob = new Blob([JSON.stringify(chaosReport, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chaos_benchmark_seed_${chaosReport.seed}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (mode === 'benchmarks') {
    return (
      <div className="flex-1 h-full overflow-y-auto p-4 sm:p-6 space-y-5 bg-[#060913]/85 text-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200/10">
          <div>
            <h2 className="text-lg font-display font-semibold text-slate-100">
              Live Stress & Industry Chaos Benchmarks
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Runs concurrent bursts (Express, node:vm, Python 3, SSRF blocking, JCS parity) plus seeded fail-closed deployment gates.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900/90 border border-slate-700/70 text-[11px] font-mono text-slate-300">
              <span>Seed</span>
              <input
                type="number"
                value={chaosSeed}
                onChange={(e) => setChaosSeed(Number(e.target.value) || 1337)}
                className="w-16 bg-transparent text-cyan-200 focus:outline-none text-right"
              />
            </label>
            <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900/90 border border-slate-700/70 text-[11px] font-mono text-slate-300">
              <span>Iter</span>
              <input
                type="number"
                min={1}
                max={10}
                value={chaosIterations}
                onChange={(e) =>
                  setChaosIterations(Math.max(1, Math.min(10, Number(e.target.value) || 1)))
                }
                className="w-10 bg-transparent text-cyan-200 focus:outline-none text-right"
              />
            </label>
            {chaosReport && (
              <button
                type="button"
                onClick={handleDownloadChaosReceipt}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600/60 text-xs font-medium text-slate-200 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Receipt JSON</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleRunLiveBenchmarks}
              disabled={isRunningBench}
              className="mercury-press inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-xs font-medium text-cyan-100 cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              <Gauge className="w-4 h-4" />
              <span>{isRunningBench ? 'Running Stress & Chaos...' : 'Run Stress & Chaos Suite'}</span>
            </button>
          </div>
        </div>

        {chaosError && (
          <div className="px-4 py-2.5 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
            {chaosError}
          </div>
        )}

        {benchResults.length === 0 && !chaosReport ? (
          <div className="obsidian-panel rounded-xl p-6 text-center space-y-2">
            <Activity className="w-6 h-6 text-cyan-300 mx-auto" />
            <div className="text-sm font-medium text-slate-200">No live benchmark recorded yet</div>
            <p className="text-xs text-slate-400 max-w-lg mx-auto">
              Run the suite above to verify HTTP throughput, node:vm & Python -I sandbox isolation, SSRF rejection, RFC 8785 cross-runtime parity, and seeded industry deployment chaos scenarios.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {benchResults.length > 0 && (
              <div className="obsidian-panel rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200/10 text-slate-400">
                    <tr>
                      <th className="py-2.5 px-4 font-medium">Concurrent Burst Probe</th>
                      <th className="py-2.5 px-3 font-medium text-right">Passed</th>
                      <th className="py-2.5 px-3 font-medium text-right">Throughput</th>
                      <th className="py-2.5 px-3 font-medium text-right">p50</th>
                      <th className="py-2.5 px-4 font-medium text-right">p95</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/10 font-mono tabular-nums">
                    {benchResults.map((row) => (
                      <tr key={row.name} className="hover:bg-white/[0.02]">
                        <td className="py-3 px-4 font-sans">
                          <div className="font-medium text-slate-100">{row.name}</div>
                          <div className="text-[11px] text-slate-400">{row.note}</div>
                        </td>
                        <td
                          className={`py-3 px-3 text-right ${
                            row.passed === row.requests ? 'text-emerald-300' : 'text-amber-300'
                          }`}
                        >
                          {row.passed}/{row.requests}
                        </td>
                        <td className="py-3 px-3 text-right text-cyan-200">{row.rps} req/s</td>
                        <td className="py-3 px-3 text-right text-slate-200">{row.p50Ms} ms</td>
                        <td className="py-3 px-4 text-right text-slate-200">{row.p95Ms} ms</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {chaosReport && (
              <div className="obsidian-panel rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200/10 flex flex-wrap items-center justify-between gap-2 bg-slate-900/50">
                  <div className="flex items-center gap-2 text-xs">
                    <ShieldCheck
                      className={`w-4 h-4 ${
                        chaosReport.verdict === 'PASS' ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    />
                    <span className="font-semibold text-slate-100">
                      Seeded Chaos & Fail-Closed Matrix ({chaosReport.contract})
                    </span>
                    <span className="font-mono text-slate-400">
                      seed={chaosReport.seed} · {chaosReport.passedScenarios}/{chaosReport.totalScenarios} passed · {chaosReport.durationMs}ms
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-mono ${
                      chaosReport.verdict === 'PASS' && !chaosReport.secretLeakDetected
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    }`}
                  >
                    {chaosReport.verdict} · LEAKS: {chaosReport.secretLeakDetected ? 'DETECTED' : '0'}
                  </span>
                </div>
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200/10 text-slate-400">
                    <tr>
                      <th className="py-2 px-4 font-medium">Domain / Scenario</th>
                      <th className="py-2 px-3 font-medium">Expected Security Boundary</th>
                      <th className="py-2 px-3 font-medium">Observed Result</th>
                      <th className="py-2 px-4 font-medium text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/10">
                    {chaosReport.scenarios.map((sc) => (
                      <tr key={`${sc.id}-${sc.iteration}`} className="hover:bg-white/[0.02]">
                        <td className="py-2.5 px-4 align-top">
                          <div className="font-mono text-[10px] uppercase tracking-wider text-cyan-300">
                            {sc.domain}
                          </div>
                          <div className="font-medium text-slate-100 mt-0.5">{sc.name}</div>
                        </td>
                        <td className="py-2.5 px-3 align-top text-slate-400">
                          {sc.expectedBoundary}
                        </td>
                        <td className="py-2.5 px-3 align-top font-mono text-[11px] text-slate-300">
                          {sc.observedResult}
                        </td>
                        <td className="py-2.5 px-4 align-top text-right font-mono">
                          <span className={sc.passed ? 'text-emerald-300' : 'text-rose-400'}>
                            {sc.passed ? 'PASS' : 'FAIL'} ({sc.durationMs}ms)
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex-1 h-full flex flex-col min-h-0 bg-[#060913]/85 text-slate-200 overflow-hidden">
      {/* Top Strategy & User-Selectable Persistence Bar */}
      <div className="shrink-0 px-4 py-3 border-b border-slate-200/10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Training Type Selector */}
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-950/80 border border-slate-200/10">
            {(Object.keys(TRAINING_TYPE_LABELS) as TrainingType[]).map((typeKey) => (
              <button
                key={typeKey}
                type="button"
                onClick={() => setTrainingType(typeKey)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
                  trainingType === typeKey
                    ? 'bg-cyan-500/20 text-cyan-100 border border-cyan-400/40'
                    : 'text-slate-400 hover:text-slate-100 border border-transparent'
                }`}
              >
                {TRAINING_TYPE_LABELS[typeKey].label}
              </button>
            ))}
          </div>

          {/* Execution Mode Selector */}
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-950/80 border border-slate-200/10">
            {(Object.keys(EXECUTION_MODE_PROFILES) as ExecutionMode[]).map((modeKey) => (
              <button
                key={modeKey}
                type="button"
                onClick={() => setExecutionMode(modeKey)}
                title={EXECUTION_MODE_PROFILES[modeKey].shortDesc}
                className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
                  executionMode === modeKey
                    ? 'bg-emerald-500/20 text-emerald-100 border border-emerald-400/40'
                    : 'text-slate-400 hover:text-slate-100 border border-transparent'
                }`}
              >
                {EXECUTION_MODE_PROFILES[modeKey].label}
              </button>
            ))}
          </div>
        </div>

        {/* User-Selectable Storage Bar */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => {
              onChangePersistenceTarget('local-and-server');
              setStorageFeedback('Saving to Browser Storage + Server JSON Snapshot.');
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border cursor-pointer whitespace-nowrap ${
              bundle.preferredStorage === 'local-and-server'
                ? 'border-cyan-400/45 bg-cyan-500/15 text-cyan-100'
                : 'border-slate-200/15 text-slate-400 hover:text-slate-200'
            }`}
          >
            <HardDrive className="w-3.5 h-3.5" />
            <span>Local + Server</span>
          </button>

          <button
            type="button"
            onClick={async () => {
              const res = await onToggleFirestore();
              setStorageFeedback(res.detail);
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border cursor-pointer whitespace-nowrap ${
              bundle.firestoreEnabled
                ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-100'
                : 'border-slate-200/15 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Cloud className="w-3.5 h-3.5" />
            <span>{bundle.firestoreEnabled ? 'Firestore On' : 'Firestore Sync'}</span>
          </button>

          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200/15 hover:border-cyan-400/45 text-slate-300 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200/15 hover:border-cyan-400/45 text-slate-300 cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import</span>
          </button>
          <button
            type="button"
            data-testid="toggle-operator-chat-btn"
            onClick={() => setIsOperatorChatOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border cursor-pointer whitespace-nowrap ${
              isOperatorChatOpen
                ? 'border-amber-400/50 bg-amber-500/15 text-amber-100'
                : 'border-slate-200/15 text-slate-300 hover:border-cyan-400/45 hover:text-white'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Operator Chat</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              file.text().then((raw) => {
                const res = onImportJson(raw);
                setStorageFeedback(res.ok ? `Imported ${file.name}.` : res.error || 'Import failed.');
              });
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {storageFeedback && (
        <div className="shrink-0 px-4 py-1.5 border-b border-slate-200/10 text-[11px] text-cyan-200 flex items-center justify-between">
          <span>{storageFeedback}</span>
          <button
            type="button"
            onClick={() => setStorageFeedback(null)}
            className="text-slate-400 hover:text-slate-100 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Split: Left Training Advisor AI / Presets | Right Visual Pipeline + Scenario Results */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Left: Training Advisor AI & Saved Concept Pipelines */}
        <section className="w-full lg:w-[40%] flex flex-col min-h-0 border-b lg:border-b-0 lg:border-r border-slate-200/10">
          <div className="px-4 py-2.5 border-b border-slate-200/10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-300" />
              <h3 className="text-xs font-display font-semibold text-slate-100">
                Training Advisor AI
              </h3>
            </div>
            <span className="text-[11px] font-mono text-slate-400 truncate">
              {selectedModel.name} · {EXECUTION_MODE_PROFILES[executionMode].label}
            </span>
          </div>

          {/* Preset & Saved Concept Pipelines Strip */}
          <div className="px-4 py-2 border-b border-slate-200/10 flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0">
            {bundle.pipelines.map((pipe) => (
              <button
                key={pipe.id}
                type="button"
                onClick={() => handleSelectPipeline(pipe)}
                className={`px-2.5 py-1 rounded-md text-[11px] border cursor-pointer whitespace-nowrap shrink-0 ${
                  activePipeline?.id === pipe.id
                    ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-100 font-medium'
                    : 'border-slate-200/15 text-slate-400 hover:text-slate-100'
                }`}
              >
                {pipe.title}
              </button>
            ))}
          </div>

          {/* Conversation */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {advisorMessages.map((msg) => (
              <div
                key={msg.id}
                className={`text-xs leading-relaxed ${
                  msg.sender === 'user'
                    ? 'ml-6 p-3 rounded-xl bg-slate-900/90 border border-slate-200/15 text-slate-100'
                    : 'mr-4 pb-3 border-b border-slate-200/10 text-slate-300'
                }`}
              >
                <div className="text-[11px] text-slate-400 mb-1 flex items-center gap-2">
                  <span>{msg.sender === 'user' ? 'Concept Input' : 'Training Advisor'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <p className="whitespace-pre-wrap">{msg.text}</p>
              </div>
            ))}
          </div>

          {/* Advisor Prompt Input */}
          <form onSubmit={handleAskAdvisor} className="p-3 border-t border-slate-200/10 shrink-0 space-y-2">
            <textarea
              value={advisorInput}
              onChange={(e) => setAdvisorInput(e.target.value)}
              rows={2}
              placeholder="Describe a workflow, sub-agent split, or edge pipeline to map and test..."
              className="w-full rounded-xl bg-slate-950/90 border border-slate-200/15 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400/50 resize-none"
            />
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleToggleVoice}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer whitespace-nowrap ${
                  isListeningVoice
                    ? 'border-rose-400/60 bg-rose-500/20 text-rose-200'
                    : 'border-slate-200/15 text-slate-300 hover:text-white'
                }`}
              >
                {isListeningVoice ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                <span>{isListeningVoice ? 'Listening...' : 'Voice Idea'}</span>
              </button>
              <button
                type="submit"
                disabled={isAdvisorThinking || !advisorInput.trim()}
                className="mercury-press inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/45 text-xs font-medium text-cyan-100 cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isAdvisorThinking ? 'Mapping...' : 'Map Concept Pipeline'}</span>
              </button>
            </div>
          </form>
        </section>

        {/* Right: Visual Pipeline Mapper + Scenario Execution & Live Alignment */}
        <section className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-5">
          {activePipeline && (
            <>
              {/* Pipeline Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 pb-3 border-b border-slate-200/10">
                <div className="min-w-0">
                  <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-2">
                    <span>{TRAINING_TYPE_LABELS[trainingType].label}</span>
                    <span aria-hidden="true">·</span>
                    <span>{EXECUTION_MODE_PROFILES[executionMode].label}</span>
                    <span aria-hidden="true">·</span>
                    <span>{EXECUTION_MODE_PROFILES[executionMode].concurrencyModel}</span>
                  </div>
                  <h2 className="text-base font-display font-semibold text-slate-100 mt-0.5">
                    {activePipeline.title}
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">{activePipeline.advisorNotes}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      updateActivePipelineStages((prev) => [
                        ...prev,
                        {
                          id: `st_${Date.now().toString(36)}`,
                          label: `Stage ${prev.length + 1}`,
                          role: 'worker',
                          wave: prev.length > 0 ? prev[prev.length - 1].wave + 1 : 1,
                          harnessKind: 'real-sandbox',
                          inputContract: 'Previous stage output',
                          outputContract: 'Verified stage JSON',
                        },
                      ])
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200/15 hover:border-cyan-400/45 text-xs text-slate-200 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Stage</span>
                  </button>
                  <button
                    type="button"
                    data-testid="run-concept-scenario-btn"
                    onClick={handleRunScenario}
                    disabled={isRunningScenario}
                    className="mercury-press inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-xs font-semibold text-emerald-100 cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{isRunningScenario ? 'Executing Waves...' : 'Run Concept Scenario'}</span>
                  </button>
                </div>
              </div>

              {/* Stage Topology */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="font-medium text-slate-300 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-cyan-300" />
                    <span>Pipeline Stage Map ({activePipeline.stages.length} stages)</span>
                  </span>
                  <span className="font-mono text-[11px]">
                    {EXECUTION_MODE_PROFILES[executionMode].computeBudget}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {activePipeline.stages.map((stage, idx) => (
                    <div
                      key={stage.id}
                      className="obsidian-panel rounded-xl p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-[11px] text-cyan-300 tabular-nums shrink-0">
                            W{stage.wave}.{idx + 1}
                          </span>
                          <input
                            type="text"
                            value={stage.label}
                            onChange={(e) => {
                              const nextLabel = e.target.value;
                              updateActivePipelineStages((prev) =>
                                prev.map((s) => (s.id === stage.id ? { ...s, label: nextLabel } : s))
                              );
                            }}
                            className="bg-transparent text-xs font-semibold text-slate-100 focus:outline-none min-w-0 w-full"
                          />
                        </div>
                        {activePipeline.stages.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateActivePipelineStages((prev) =>
                                prev.filter((s) => s.id !== stage.id)
                              )
                            }
                            aria-label="Remove stage"
                            className="p-1 text-slate-500 hover:text-rose-300 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="text-[11px] text-slate-400">
                        <span>{stage.inputContract}</span>
                        <span className="mx-1.5" aria-hidden="true">→</span>
                        <span className="text-slate-300">{stage.outputContract}</span>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/10">
                        <label className="text-[11px] text-slate-400 flex items-center gap-1.5">
                          <Cpu className="w-3 h-3" />
                          <select
                            value={stage.harnessKind}
                            onChange={(e) => {
                              const hk = e.target.value as HarnessKind;
                              updateActivePipelineStages((prev) =>
                                prev.map((s) => (s.id === stage.id ? { ...s, harnessKind: hk } : s))
                              );
                            }}
                            className="bg-slate-950 border border-slate-200/15 rounded px-1.5 py-0.5 text-[11px] text-slate-200"
                          >
                            <option value="real-health">Real Health Probe</option>
                            <option value="real-sandbox">Real node:vm Sandbox</option>
                            <option value="real-contract">Real JCS Contract Parity</option>
                            <option value="scenario-sim">Scenario Simulation Gate</option>
                          </select>
                        </label>
                        <span className="text-[10px] font-mono text-slate-500 uppercase">
                          {stage.role}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Execution Result & Pre-Live Alignment */}
              {activeRunResult && (
                <div className="obsidian-panel rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200/10">
                    <div className="flex items-center gap-2">
                      {activeRunResult.accreditationStatus === 'live-accredited' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                      )}
                      <div>
                        <div className="text-xs font-display font-semibold text-slate-100">
                          {activeRunResult.accreditationStatus === 'live-accredited'
                            ? 'Live Accredited Verification'
                            : 'Scenario Simulation · Non-Accredited'}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                          {EXECUTION_MODE_PROFILES[activeRunResult.executionMode].label} ·{' '}
                          {activeRunResult.totalDurationMs} ms ·{' '}
                          {new Date(activeRunResult.executedAt).toLocaleTimeString()}
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-[11px] text-slate-400">Live Alignment Score</div>
                      <div className="text-lg font-display font-semibold text-cyan-300 tabular-nums">
                        {activeRunResult.alignmentScore}%
                      </div>
                    </div>
                  </div>

                  {/* Per-Stage Traces */}
                  <div className="divide-y divide-slate-200/10">
                    {activeRunResult.stageTraces.map((tr) => (
                      <div
                        key={tr.stageId}
                        className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                              W{tr.wave}
                            </span>
                            <span className="font-medium text-slate-100">{tr.label}</span>
                            <span
                              className={`text-[11px] font-mono ${
                                tr.status === 'passed'
                                  ? 'text-emerald-300'
                                  : tr.status === 'failed'
                                  ? 'text-rose-300'
                                  : 'text-amber-300'
                              }`}
                            >
                              {tr.status}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{tr.summary}</div>
                        </div>
                        <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                          {tr.durationMs} ms
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Pre-Live Modification Checklist */}
                  <div className="pt-2 border-t border-slate-200/10 space-y-1">
                    <div className="text-[11px] font-medium text-slate-300 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-cyan-300" />
                      <span>Pre-Live Readiness Notes</span>
                    </div>
                    <ul className="space-y-1 text-[11px] text-slate-400">
                      {activeRunResult.livePromotionChecklist.map((item, i) => (
                        <li key={i}>• {item}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </>
          )}
        </section>

        <OperatorChatDock
          selectedModel={selectedModel}
          isOpen={isOperatorChatOpen}
          onToggleOpen={() => setIsOperatorChatOpen((prev) => !prev)}
        />
      </div>
    </div>
  );
};
