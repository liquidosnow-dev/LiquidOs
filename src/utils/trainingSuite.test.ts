import { describe, it, expect } from 'vitest';
import {
  computeLiveAlignmentSummary,
  computeTestingDayStats,
  createInitialBuildTracker,
  createPresetPipelines,
  parseTrainingAdvisorResponse,
  recordVerificationRun,
  toCalendarDayKey,
} from './trainingSuite';

describe('trainingSuite domain logic', () => {
  it('tracks distinct calendar testing days and active streaks cleanly', () => {
    const day1 = Date.UTC(2026, 11, 1, 14, 0, 0);
    const day2 = Date.UTC(2026, 11, 2, 16, 0, 0);
    const day3 = Date.UTC(2026, 11, 3, 18, 0, 0);

    let tracker = createInitialBuildTracker(day1);
    expect(tracker.activeDayKeys).toEqual([toCalendarDayKey(day1)]);

    tracker = recordVerificationRun(
      tracker,
      { vitestScore: { passed: 179, failed: 0, total: 179 } },
      day2
    );
    tracker = recordVerificationRun(
      tracker,
      { liveChecks: { healthOk: true, jsSandboxMs: 12, jcsParityOk: true } },
      day3
    );

    const stats = computeTestingDayStats(tracker, day3);
    expect(stats.activeTestingDaysCount).toBe(3);
    expect(stats.calendarDaysElapsed).toBe(3);
    expect(stats.currentStreakDays).toBe(3);
    expect(stats.isActiveToday).toBe(true);
    expect(tracker.totalVerifiedRuns).toBe(2);
    expect(tracker.lastVitestScore?.passed).toBe(179);
  });

  it('parses fenced training-pipeline JSON from advisor response accurately', () => {
    const raw = [
      'Split validation into parallel atomic checks before final promotion.',
      '```training-pipeline',
      JSON.stringify({
        title: 'Atomic Gate Flow',
        advisorNotes: 'Runs sandbox and contract checks in parallel.',
        stages: [
          {
            id: 's1',
            label: 'Health Probe',
            role: 'intake',
            wave: 1,
            harnessKind: 'real-health',
            inputContract: 'GET /api/health',
            outputContract: '200 OK',
          },
          {
            id: 's2',
            label: 'Sandbox Sub-Agent',
            role: 'worker',
            wave: 2,
            harnessKind: 'real-sandbox',
            inputContract: 'JS snippet',
            outputContract: 'JSON output',
            codeSnippet: 'console.log(JSON.stringify({ ok: true }));',
          },
        ],
      }),
      '```',
    ].join('\n');

    const parsed = parseTrainingAdvisorResponse(
      raw,
      'Validate health and sandbox',
      'pipeline-dry-run',
      'atomic-sub-agent'
    );

    expect(parsed.pipeline.title).toBe('Atomic Gate Flow');
    expect(parsed.pipeline.stages).toHaveLength(2);
    expect(parsed.pipeline.stages[1].harnessKind).toBe('real-sandbox');
    expect(parsed.replyMarkdown).toContain('parallel atomic checks');
  });

  it('distinguishes scenario-simulation vs live-accredited alignment cleanly', () => {
    const simResult = computeLiveAlignmentSummary(
      [
        {
          stageId: '1',
          label: 'Health',
          wave: 1,
          harnessKind: 'real-health',
          status: 'passed',
          durationMs: 10,
          summary: 'OK',
          liveDeltaNote: 'Real',
        },
        {
          stageId: '2',
          label: 'Gate',
          wave: 2,
          harnessKind: 'scenario-sim',
          status: 'simulated',
          durationMs: 25,
          summary: 'Sim passed',
          liveDeltaNote: 'Simulated gate',
        },
      ],
      'atomic-sub-agent'
    );

    expect(simResult.accreditationStatus).toBe('scenario-simulation');
    expect(simResult.alignmentScore).toBeGreaterThan(70);
    expect(simResult.livePromotionChecklist[0]).toContain('scenario-simulated');

    const liveResult = computeLiveAlignmentSummary(
      [
        {
          stageId: '1',
          label: 'Health',
          wave: 1,
          harnessKind: 'real-health',
          status: 'passed',
          durationMs: 10,
          summary: 'OK',
          liveDeltaNote: 'Real',
        },
      ],
      'single-pass'
    );
    expect(liveResult.accreditationStatus).toBe('live-accredited');
    expect(liveResult.alignmentScore).toBe(100);
  });

  it('creates starter preset pipelines across training modes', () => {
    const presets = createPresetPipelines();
    expect(presets.length).toBeGreaterThanOrEqual(3);
    expect(presets.some((p) => p.executionMode === 'atomic-sub-agent')).toBe(true);
    expect(presets.some((p) => p.executionMode === 'quantized-edge')).toBe(true);
  });
});
