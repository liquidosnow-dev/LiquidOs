import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  HelpCircle,
  History,
  Home,
  LayoutTemplate,
  Palette,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Sparkles,
  Terminal,
  Trash2,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import { ModelOption } from '../../types';
import {
  ApprovedSlideVisual,
  cloneDeck,
  createDefaultPresentationDeck,
  DECK_FONTS,
  DECK_THEMES,
  DeckFontId,
  DeckThemeId,
  DeckVersionSnapshot,
  parseAssistantPresentationResponse,
  PresentationDeck,
  PresentationSlide,
  SlideFocusSection,
  SlideLayout,
  SlideTransition,
  SuggestedDeckRevision,
  buildPresentationSystemPrompt,
} from '../../utils/presentationStudio';
import { SlideRenderer } from './SlideRenderer';
import { PresentationSandboxHost } from './PresentationSandboxHost';

interface StudioChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  content: string;
  followUpQuestions?: string[];
  timestamp: number;
}

interface LivePresentationStudioProps {
  selectedModel: ModelOption;
  onEnterWorkspaceHome: () => void;
}

const ONBOARDING_STORAGE_KEY = 'liquidos_presentation_onboarding_dismissed';

const LAYOUT_OPTIONS: { id: SlideLayout; label: string; tip: string }[] = [
  { id: 'title-hero', label: 'Title Hero', tip: 'Large focal headline, narrative lead, and 3 takeaway cards' },
  { id: 'two-column', label: 'Two Column', tip: 'Narrative on the left paired with bullets or approved visual on the right' },
  { id: 'metrics-grid', label: 'Metrics Grid', tip: 'Headline paired with structured KPI blocks and optional chart' },
  { id: 'visual-focus', label: 'Visual Focus', tip: 'Emphasizes sandbox SVG charts or computed datasets alongside brief text' },
  { id: 'closing', label: 'Closing', tip: 'Centered decision summary and next-step actions' },
];

const TRANSITION_OPTIONS: { id: SlideTransition; label: string; tip: string }[] = [
  { id: 'fade', label: 'Fade', tip: 'Gentle opacity dissolve between slides' },
  { id: 'slide', label: 'Slide', tip: 'Horizontal entrance for sequential progression' },
  { id: 'zoom', label: 'Zoom', tip: 'Subtle scale-in for milestone or closing slides' },
  { id: 'none', label: 'None', tip: 'Instant cut with zero transition animation' },
];

export const LivePresentationStudio: React.FC<LivePresentationStudioProps> = ({
  selectedModel,
  onEnterWorkspaceHome,
}) => {
  const [deck, setDeck] = useState<PresentationDeck>(() => createDefaultPresentationDeck());
  const [undoStack, setUndoStack] = useState<PresentationDeck[]>([]);
  const [redoStack, setRedoStack] = useState<PresentationDeck[]>([]);
  const [versions, setVersions] = useState<DeckVersionSnapshot[]>(() => [
    {
      id: 'ver_1',
      versionNumber: 1,
      label: 'v1 · Initial Baseline',
      summary: 'Starter 4-slide architecture deck',
      timestamp: Date.now(),
      deck: createDefaultPresentationDeck(),
    },
  ]);

  const [selectedSlideId, setSelectedSlideId] = useState<string>('slide_1');
  const [focusSection, setFocusSection] = useState<SlideFocusSection>('content');
  const [chatHeightPct, setChatHeightPct] = useState<number>(38);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);

  const [showBriefFields, setShowBriefFields] = useState(false);
  const [showVersionsPanel, setShowVersionsPanel] = useState(false);
  const [showInspector, setShowInspector] = useState(true);
  const [showSandboxHost, setShowSandboxHost] = useState(false);
  const [isPresenting, setIsPresenting] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(ONBOARDING_STORAGE_KEY) !== 'true';
    } catch {
      return true;
    }
  });

  const [chatMessages, setChatMessages] = useState<StudioChatMessage[]>([
    {
      id: 'msg_welcome',
      sender: 'assistant',
      content:
        'Describe your topic, audience, purpose, tone, and slide count below. I will outline revisions for you to **preview before applying**, and you can run data/chart scripts in the isolated Sandbox Host anytime.',
      followUpQuestions: [
        'Turn this into a 5-slide executive pitch for product leadership',
        'Make Slide 2 sharper and add a customer adoption risk bullet',
        'Switch the deck tone to technical & analytical for engineering review',
      ],
      timestamp: Date.now(),
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [pendingRevision, setPendingRevision] = useState<SuggestedDeckRevision | null>(null);
  const [showRevisionDiff, setShowRevisionDiff] = useState(true);

  const containerRef = useRef<HTMLDivElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const activeSlideIndex = Math.max(
    0,
    deck.slides.findIndex((s) => s.id === selectedSlideId)
  );
  const activeSlide = deck.slides[activeSlideIndex] || deck.slides[0];

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, pendingRevision]);

  useEffect(() => {
    if (!isDraggingSplit) return;
    const handleMove = (e: MouseEvent) => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const relY = e.clientY - rect.top;
      const pct = Math.min(68, Math.max(24, Math.round((relY / Math.max(1, rect.height)) * 100)));
      setChatHeightPct(pct);
    };
    const handleUp = () => setIsDraggingSplit(false);
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
    };
  }, [isDraggingSplit]);

  const commitDeckChange = (
    updater: (prev: PresentationDeck) => PresentationDeck,
    snapshotLabel?: string
  ) => {
    setDeck((prev) => {
      const next = updater(cloneDeck(prev));
      setUndoStack((u) => [...u.slice(-24), cloneDeck(prev)]);
      setRedoStack([]);
      if (snapshotLabel) {
        setVersions((vers) => [
          {
            id: `ver_${Date.now().toString(36)}`,
            versionNumber: (vers[0]?.versionNumber || 1) + 1,
            label: `v${(vers[0]?.versionNumber || 1) + 1} · ${snapshotLabel}`,
            summary: `${next.slides.length} slides · ${DECK_THEMES[next.theme].name}`,
            timestamp: Date.now(),
            deck: cloneDeck(next),
          },
          ...vers.slice(0, 14),
        ]);
      }
      return next;
    });
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((u) => u.slice(0, -1));
    setRedoStack((r) => [...r, cloneDeck(deck)]);
    setDeck(cloneDeck(previous));
    if (!previous.slides.some((s) => s.id === selectedSlideId)) {
      setSelectedSlideId(previous.slides[0]?.id || '');
    }
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, cloneDeck(deck)]);
    setDeck(cloneDeck(next));
    if (!next.slides.some((s) => s.id === selectedSlideId)) {
      setSelectedSlideId(next.slides[0]?.id || '');
    }
  };

  const handleRestoreVersion = (snap: DeckVersionSnapshot) => {
    commitDeckChange(() => cloneDeck(snap.deck), `Restored ${snap.label}`);
    setSelectedSlideId(snap.deck.slides[0]?.id || '');
    setShowVersionsPanel(false);
  };

  const handleDismissOnboarding = () => {
    setShowOnboarding(false);
    try {
      window.localStorage.setItem(ONBOARDING_STORAGE_KEY, 'true');
    } catch {
      // Ignore storage failures
    }
  };

  const handleSendChat = async (overridePrompt?: string) => {
    const prompt = (overridePrompt ?? chatInput).trim();
    if (!prompt || isSending) return;

    const userMsg: StudioChatMessage = {
      id: `u_${Date.now().toString(36)}`,
      sender: 'user',
      content: prompt,
      timestamp: Date.now(),
    };

    setChatMessages((prev) => [...prev, userMsg]);
    if (!overridePrompt) setChatInput('');
    setIsSending(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: selectedModel.id,
          systemInstruction: buildPresentationSystemPrompt(deck),
          messages: [
            ...chatMessages.map((m) => ({
              id: m.id,
              sender: m.sender,
              content: m.content,
              timestamp: m.timestamp,
            })),
            userMsg,
          ],
        }),
      });

      const data = await res.json().catch(() => null);
      const rawText = typeof data?.text === 'string' ? data.text : '';
      const { replyMarkdown, suggestedRevision } = parseAssistantPresentationResponse(
        rawText,
        deck,
        prompt
      );

      setChatMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now().toString(36)}`,
          sender: 'assistant',
          content: replyMarkdown,
          followUpQuestions: suggestedRevision?.followUpQuestions,
          timestamp: Date.now(),
        },
      ]);

      if (suggestedRevision) {
        setPendingRevision(suggestedRevision);
        setShowRevisionDiff(true);
      }
    } catch {
      const { replyMarkdown, suggestedRevision } = parseAssistantPresentationResponse('', deck, prompt);
      setChatMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now().toString(36)}`,
          sender: 'assistant',
          content: replyMarkdown,
          followUpQuestions: suggestedRevision?.followUpQuestions,
          timestamp: Date.now(),
        },
      ]);
      if (suggestedRevision) {
        setPendingRevision(suggestedRevision);
      }
    } finally {
      setIsSending(false);
    }
  };

  const handleApplyRevision = () => {
    if (!pendingRevision) return;
    const targetDeck = pendingRevision.proposedDeck;
    commitDeckChange(() => targetDeck, pendingRevision.summary.slice(0, 40));
    if (!targetDeck.slides.some((s) => s.id === selectedSlideId)) {
      setSelectedSlideId(targetDeck.slides[0]?.id || '');
    }
    setPendingRevision(null);
  };

  const updateActiveSlide = (updater: (slide: PresentationSlide) => PresentationSlide) => {
    if (!activeSlide) return;
    commitDeckChange((d) => ({
      ...d,
      slides: d.slides.map((s) => (s.id === activeSlide.id ? updater(s) : s)),
    }));
  };

  const handleMoveSlide = (direction: -1 | 1) => {
    const targetIdx = activeSlideIndex + direction;
    if (targetIdx < 0 || targetIdx >= deck.slides.length) return;
    commitDeckChange((d) => {
      const copy = [...d.slides];
      const [moved] = copy.splice(activeSlideIndex, 1);
      copy.splice(targetIdx, 0, moved);
      return { ...d, slides: copy };
    }, `Reordered "${activeSlide?.title.slice(0, 24) || 'Slide'}"`);
  };

  const handleAddSlide = () => {
    const newId = `slide_${Date.now().toString(36)}`;
    const newSlide: PresentationSlide = {
      id: newId,
      kicker: `Section ${deck.slides.length + 1}`,
      title: 'New Supporting Slide',
      narrative: 'Add context or refine this slide in the chat pane above.',
      bullets: ['Key observation', 'Supporting proof point'],
      layout: 'two-column',
      transition: 'fade',
    };
    commitDeckChange((d) => ({
      ...d,
      slides: [...d.slides, newSlide],
      targetLength: d.slides.length + 1,
    }), 'Added Slide');
    setSelectedSlideId(newId);
    setFocusSection('content');
  };

  const handleDuplicateSlide = () => {
    if (!activeSlide) return;
    const dupId = `slide_${Date.now().toString(36)}`;
    const dup: PresentationSlide = {
      ...JSON.parse(JSON.stringify(activeSlide)),
      id: dupId,
      title: `${activeSlide.title} (Copy)`,
    };
    commitDeckChange((d) => {
      const copy = [...d.slides];
      copy.splice(activeSlideIndex + 1, 0, dup);
      return { ...d, slides: copy, targetLength: copy.length };
    }, 'Duplicated Slide');
    setSelectedSlideId(dupId);
  };

  const handleDeleteSlide = () => {
    if (deck.slides.length <= 1 || !activeSlide) return;
    const remaining = deck.slides.filter((s) => s.id !== activeSlide.id);
    commitDeckChange(
      (d) => ({
        ...d,
        slides: d.slides.filter((s) => s.id !== activeSlide.id),
        targetLength: d.slides.length - 1,
      }),
      `Removed "${activeSlide.title.slice(0, 22)}"`
    );
    setSelectedSlideId(remaining[Math.max(0, activeSlideIndex - 1)].id);
  };

  const handleAttachSandboxVisual = (visual: ApprovedSlideVisual) => {
    if (!activeSlide) return;
    commitDeckChange(
      (d) => ({
        ...d,
        slides: d.slides.map((s) =>
          s.id === activeSlide.id
            ? {
                ...s,
                visualArtifact: visual,
                layout: s.layout === 'title-hero' || s.layout === 'closing' ? 'visual-focus' : s.layout,
              }
            : s
        ),
      }),
      `Attached "${visual.title}"`
    );
  };

  const currentVersionNum = versions[0]?.versionNumber || 1;

  return (
    <div
      ref={containerRef}
      data-testid="live-presentation-studio"
      className="relative flex-1 min-h-0 flex flex-col overflow-hidden bg-[#060913]/90"
    >
      {/* Studio Foyer Header Bar */}
      <div className="shrink-0 px-3 sm:px-5 py-2 border-b border-slate-200/15 bg-slate-950/80 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="text-sm sm:text-base font-semibold tracking-tight text-slate-100 whitespace-nowrap">
            Live Presentation Studio
          </h1>
          <div className="hidden md:flex items-center gap-2 text-xs text-slate-400 tabular-nums whitespace-nowrap">
            <span>{deck.slides.length} slides</span>
            <span aria-hidden="true">·</span>
            <span>v{currentVersionNum}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate max-w-[180px]">{DECK_THEMES[deck.theme].name}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap shrink-0">
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            title="Undo last deck edit"
            className="p-1.5 rounded-lg border border-slate-300/15 bg-slate-900/80 text-slate-200 hover:border-cyan-400/40 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            title="Redo undone deck edit"
            className="p-1.5 rounded-lg border border-slate-300/15 bg-slate-900/80 text-slate-200 hover:border-cyan-400/40 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowVersionsPanel((v) => !v)}
              title="Inspect and restore saved deck versions"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer whitespace-nowrap tabular-nums ${
                showVersionsPanel
                  ? 'bg-cyan-500/15 border-cyan-400/45 text-cyan-200'
                  : 'bg-slate-900/80 border-slate-300/15 text-slate-200 hover:border-cyan-400/40'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Versions ({versions.length})</span>
            </button>

            {showVersionsPanel && (
              <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-24px)] rounded-xl bg-slate-950 border border-slate-200/20 shadow-2xl p-2 z-50 space-y-1.5">
                <div className="px-2 py-1 flex items-center justify-between border-b border-slate-200/10 text-xs font-semibold text-slate-200">
                  <span>Revision Snapshots</span>
                  <button
                    type="button"
                    onClick={() => setShowVersionsPanel(false)}
                    className="text-slate-400 hover:text-white cursor-pointer"
                    aria-label="Close version history"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="max-h-64 overflow-y-auto space-y-1">
                  {versions.map((ver, idx) => (
                    <div
                      key={ver.id}
                      className="rounded-lg border border-slate-200/10 bg-slate-900/60 px-2.5 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-100 truncate">
                          {ver.label}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {ver.summary}
                        </div>
                      </div>
                      {idx > 0 && (
                        <button
                          type="button"
                          onClick={() => handleRestoreVersion(ver)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-cyan-500/20 text-[11px] text-cyan-200 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Restore</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowSandboxHost((s) => !s)}
            title="Toggle isolated Sandbox Host & Terminal for custom charts and scripts"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer whitespace-nowrap ${
              showSandboxHost
                ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200'
                : 'bg-slate-900/80 border-slate-300/15 text-slate-200 hover:border-cyan-400/40'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Sandbox Host</span>
          </button>

          <button
            type="button"
            onClick={() => setShowInspector((v) => !v)}
            title="Toggle contextual slide & element controls"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer whitespace-nowrap ${
              showInspector
                ? 'bg-cyan-500/15 border-cyan-400/45 text-cyan-200'
                : 'bg-slate-900/80 border-slate-300/15 text-slate-200 hover:border-cyan-400/40'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Inspector</span>
          </button>

          <button
            type="button"
            onClick={() => setIsPresenting(true)}
            title="Launch full-screen presentation slideshow preview"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300/20 bg-slate-900/80 hover:border-cyan-400/45 text-xs font-medium text-slate-100 cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 text-cyan-300" />
            <span>Present</span>
          </button>

          <button
            type="button"
            onClick={() => setShowOnboarding((v) => !v)}
            title="Toggle quick studio walkthrough"
            aria-label="Toggle quick studio walkthrough"
            className="p-1.5 rounded-lg border border-slate-300/15 bg-slate-900/80 text-slate-300 hover:text-white cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            data-testid="enter-workspace-home-btn"
            onClick={onEnterWorkspaceHome}
            title="Switch from the pregame foyer into the full LiquidOS Spatial Stage"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-xs font-semibold text-slate-950 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Home className="w-3.5 h-3.5" />
            <span>Workspace Home</span>
          </button>
        </div>
      </div>

      {/* Dismissible First-Use Onboarding */}
      {showOnboarding && (
        <div className="shrink-0 px-4 py-2 bg-slate-900/85 border-b border-slate-200/15 flex items-center justify-between gap-4 text-xs text-slate-300">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold text-cyan-300">Quick Start:</span>
            <span>1. Describe topic, audience &amp; tone in the top chat</span>
            <span aria-hidden="true">·</span>
            <span>2. Preview &amp; apply proposed revisions in the bottom deck</span>
            <span aria-hidden="true">·</span>
            <span>3. Click any slide element to edit or run isolated Sandbox scripts</span>
          </div>
          <button
            type="button"
            onClick={handleDismissOnboarding}
            className="text-slate-400 hover:text-white px-2 py-0.5 rounded border border-slate-300/15 text-[11px] cursor-pointer whitespace-nowrap shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Split Workspace: Top Chat Pane + Resizable Divider + Bottom Presentation Pane */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {/* TOP PANE: Chat Collaboration */}
        <section
          aria-label="Presentation Assistant Chat Pane"
          style={{ height: `${chatHeightPct}%` }}
          className="shrink-0 min-h-[150px] flex flex-col border-b border-slate-200/15 bg-slate-950/65 overflow-hidden"
        >
          {/* Compact Brief Toolbar */}
          <div className="shrink-0 px-3 sm:px-5 py-1.5 border-b border-slate-200/10 flex flex-wrap items-center justify-between gap-2 bg-slate-900/40 text-xs">
            <div className="flex items-center gap-2 min-w-0 text-slate-300 truncate">
              <Sparkles className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              <span className="font-medium text-slate-100 truncate">{deck.title}</span>
              <span className="text-slate-500 hidden sm:inline" aria-hidden="true">·</span>
              <span className="text-slate-400 hidden sm:inline truncate">
                Audience: {deck.audience} · Tone: {deck.tone} · Target: {deck.targetLength} slides
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowBriefFields((b) => !b)}
              className="text-[11px] text-cyan-300 hover:text-cyan-200 cursor-pointer whitespace-nowrap shrink-0"
            >
              {showBriefFields ? 'Hide Brief Fields' : 'Edit Brief (Topic / Audience / Tone)'}
            </button>
          </div>

          {showBriefFields && (
            <div className="shrink-0 px-3 sm:px-5 py-2 border-b border-slate-200/10 bg-slate-900/60 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 text-xs">
              <label className="space-y-0.5">
                <span className="text-[11px] text-slate-400">Topic</span>
                <input
                  type="text"
                  value={deck.topic}
                  onChange={(e) => setDeck((d) => ({ ...d, topic: e.target.value }))}
                  className="w-full rounded bg-slate-950 border border-slate-300/20 px-2 py-1 text-xs text-slate-100"
                />
              </label>
              <label className="space-y-0.5">
                <span className="text-[11px] text-slate-400">Audience</span>
                <input
                  type="text"
                  value={deck.audience}
                  onChange={(e) => setDeck((d) => ({ ...d, audience: e.target.value }))}
                  className="w-full rounded bg-slate-950 border border-slate-300/20 px-2 py-1 text-xs text-slate-100"
                />
              </label>
              <label className="space-y-0.5">
                <span className="text-[11px] text-slate-400">Purpose</span>
                <input
                  type="text"
                  value={deck.purpose}
                  onChange={(e) => setDeck((d) => ({ ...d, purpose: e.target.value }))}
                  className="w-full rounded bg-slate-950 border border-slate-300/20 px-2 py-1 text-xs text-slate-100"
                />
              </label>
              <label className="space-y-0.5">
                <span className="text-[11px] text-slate-400">Tone</span>
                <input
                  type="text"
                  value={deck.tone}
                  onChange={(e) => setDeck((d) => ({ ...d, tone: e.target.value }))}
                  className="w-full rounded bg-slate-950 border border-slate-300/20 px-2 py-1 text-xs text-slate-100"
                />
              </label>
              <label className="space-y-0.5">
                <span className="text-[11px] text-slate-400">Desired Slides</span>
                <input
                  type="number"
                  min={2}
                  max={12}
                  value={deck.targetLength}
                  onChange={(e) =>
                    setDeck((d) => ({
                      ...d,
                      targetLength: Math.max(2, Math.min(12, Number(e.target.value) || 4)),
                    }))
                  }
                  className="w-full rounded bg-slate-950 border border-slate-300/20 px-2 py-1 text-xs text-slate-100 font-mono tabular-nums"
                />
              </label>
            </div>
          )}

          {/* Scrollable Chat + Pending Revision Review Card */}
          <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 py-2.5 space-y-2.5">
            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-3xl rounded-xl px-3.5 py-2 text-xs leading-relaxed border ${
                    msg.sender === 'user'
                      ? 'bg-cyan-500/15 border-cyan-400/35 text-slate-100'
                      : 'bg-slate-900/80 border-slate-200/15 text-slate-200'
                  }`}
                >
                  <div className="whitespace-pre-wrap">{msg.content}</div>
                  {msg.followUpQuestions && msg.followUpQuestions.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-slate-200/10 flex flex-wrap gap-1.5">
                      {msg.followUpQuestions.map((q, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => void handleSendChat(q)}
                          className="text-left px-2.5 py-1 rounded-md bg-slate-950/90 border border-slate-300/20 hover:border-cyan-400/50 text-[11px] text-cyan-200 cursor-pointer"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {pendingRevision && (
              <div
                data-testid="pending-revision-card"
                className="max-w-3xl rounded-xl border border-amber-400/40 bg-amber-950/20 p-3 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-amber-200">
                    Suggested Revision Ready — {pendingRevision.summary}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowRevisionDiff((v) => !v)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-900 border border-slate-300/20 text-[11px] text-slate-200 cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                      <span>{showRevisionDiff ? 'Hide Diff' : 'Preview Diff'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleApplyRevision}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-[11px] font-semibold text-slate-950 cursor-pointer"
                    >
                      <Check className="w-3 h-3" />
                      <span>Apply to Deck</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingRevision(null)}
                      className="px-2 py-1 rounded bg-slate-900 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                    >
                      Discard
                    </button>
                  </div>
                </div>

                {showRevisionDiff && (
                  <ul className="space-y-1 text-[11px] font-mono text-slate-200 border-t border-amber-400/20 pt-2">
                    {pendingRevision.diff.changes.map((line, i) => (
                      <li
                        key={i}
                        className={
                          line.startsWith('+')
                            ? 'text-emerald-300'
                            : line.startsWith('-')
                            ? 'text-rose-300'
                            : 'text-amber-200'
                        }
                      >
                        {line}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div ref={chatEndRef} />
          </div>

          {/* Chat Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSendChat();
            }}
            className="shrink-0 px-3 sm:px-5 py-2 border-t border-slate-200/10 bg-slate-950/80 flex items-center gap-2"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Describe topic, audience, tone, or request a slide update..."
              className="flex-1 rounded-lg bg-slate-900 border border-slate-300/20 px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              disabled={isSending || !chatInput.trim()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-45 text-xs font-semibold text-slate-950 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSending ? 'Drafting...' : 'Send'}</span>
            </button>
          </form>
        </section>

        {/* RESIZABLE HORIZONTAL DIVIDER */}
        <div
          role="separator"
          tabIndex={0}
          aria-orientation="horizontal"
          aria-label="Resize chat and presentation panes"
          aria-valuemin={24}
          aria-valuemax={68}
          aria-valuenow={chatHeightPct}
          onMouseDown={() => setIsDraggingSplit(true)}
          onDoubleClick={() => setChatHeightPct(38)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp') {
              e.preventDefault();
              setChatHeightPct((p) => Math.max(24, p - 4));
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              setChatHeightPct((p) => Math.min(68, p + 4));
            }
          }}
          title="Drag to resize top chat & bottom presentation panes · Double-click to reset"
          className={`h-2 shrink-0 flex items-center justify-center cursor-row-resize select-none border-b border-slate-200/15 transition-colors ${
            isDraggingSplit ? 'bg-cyan-500/35' : 'bg-slate-900/90 hover:bg-cyan-500/20'
          }`}
        >
          <span className="w-12 h-0.5 rounded-full bg-slate-500/70" />
        </div>

        {/* BOTTOM PANE: Live Presentation Deck + Contextual Editor + Optional Sandbox Host */}
        <section
          aria-label="Live Presentation Preview and Contextual Editor"
          className="flex-1 min-h-0 flex overflow-hidden"
        >
          {/* Left Slide Outline Rail */}
          <aside className="w-44 sm:w-52 shrink-0 border-r border-slate-200/15 bg-slate-950/75 flex flex-col overflow-hidden">
            <div className="shrink-0 px-2.5 py-2 border-b border-slate-200/10 flex items-center justify-between gap-1">
              <span className="text-xs font-semibold text-slate-200">Slides</span>
              <button
                type="button"
                onClick={handleAddSlide}
                title="Add a new slide to the deck"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-cyan-500/20 text-[11px] text-cyan-200 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add</span>
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-1.5">
              {deck.slides.map((slide, idx) => {
                const isSelected = slide.id === activeSlide?.id;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => setSelectedSlideId(slide.id)}
                    className={`w-full text-left rounded-lg border p-2 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-cyan-500/15 border-cyan-400/50 text-white'
                        : 'bg-slate-900/60 border-slate-200/10 text-slate-300 hover:border-slate-300/30'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 tabular-nums">
                      <span>Slide {idx + 1}</span>
                      <span>{slide.layout}</span>
                    </div>
                    <div className="text-xs font-medium truncate mt-0.5">{slide.title}</div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Center Live Slide Preview Stage */}
          <div className="flex-1 min-w-0 flex flex-col bg-[#050811] overflow-hidden">
            <div className="shrink-0 px-4 py-1.5 border-b border-slate-200/10 flex items-center justify-between gap-2 text-xs text-slate-400">
              <span className="truncate">
                Click any element on the slide to focus its contextual controls
              </span>
              <div className="flex items-center gap-1.5 shrink-0 tabular-nums font-mono">
                <button
                  type="button"
                  onClick={() => {
                    if (activeSlideIndex > 0) setSelectedSlideId(deck.slides[activeSlideIndex - 1].id);
                  }}
                  disabled={activeSlideIndex === 0}
                  aria-label="Previous slide"
                  className="p-1 rounded bg-slate-900 border border-slate-300/15 text-slate-200 disabled:opacity-35 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span>
                  {activeSlideIndex + 1} / {deck.slides.length}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (activeSlideIndex < deck.slides.length - 1) {
                      setSelectedSlideId(deck.slides[activeSlideIndex + 1].id);
                    }
                  }}
                  disabled={activeSlideIndex >= deck.slides.length - 1}
                  aria-label="Next slide"
                  className="p-1 rounded bg-slate-900 border border-slate-300/15 text-slate-200 disabled:opacity-35 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5 flex items-center justify-center">
              {activeSlide && (
                <div className="w-full max-w-4xl">
                  <SlideRenderer
                    slide={activeSlide}
                    themeId={deck.theme}
                    fontId={deck.font}
                    slideIndex={activeSlideIndex}
                    totalSlides={deck.slides.length}
                    onFocusSection={(sec) => {
                      setFocusSection(sec);
                      setShowInspector(true);
                    }}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Right Contextual Slide & Element Controls */}
          {showInspector && activeSlide && (
            <aside
              aria-label="Contextual Slide Editor"
              className="w-64 sm:w-72 shrink-0 border-l border-slate-200/15 bg-slate-950/85 flex flex-col overflow-hidden"
            >
              <div className="shrink-0 px-3 py-2 border-b border-slate-200/10 flex items-center gap-1 text-xs">
                <button
                  type="button"
                  onClick={() => setFocusSection('content')}
                  title="Edit slide heading, narrative, bullets, and speaker notes"
                  className={`flex-1 py-1 rounded text-center cursor-pointer ${
                    focusSection === 'content'
                      ? 'bg-cyan-500/20 text-cyan-200 font-medium'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Content
                </button>
                <button
                  type="button"
                  onClick={() => setFocusSection('style')}
                  title="Choose layout, color palette, typography, and visual"
                  className={`flex-1 py-1 rounded text-center cursor-pointer ${
                    focusSection === 'style'
                      ? 'bg-cyan-500/20 text-cyan-200 font-medium'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Style
                </button>
                <button
                  type="button"
                  onClick={() => setFocusSection('motion')}
                  title="Reorder, duplicate, delete, or adjust slide transition"
                  className={`flex-1 py-1 rounded text-center cursor-pointer ${
                    focusSection === 'motion'
                      ? 'bg-cyan-500/20 text-cyan-200 font-medium'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Order
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3 text-xs">
                {focusSection === 'content' && (
                  <>
                    <label className="block space-y-1">
                      <span className="text-[11px] text-slate-400">Section Kicker</span>
                      <input
                        type="text"
                        value={activeSlide.kicker}
                        onChange={(e) =>
                          updateActiveSlide((s) => ({ ...s, kicker: e.target.value }))
                        }
                        className="w-full rounded bg-slate-900 border border-slate-300/20 px-2.5 py-1.5 text-xs text-slate-100"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] text-slate-400">Slide Heading</span>
                      <input
                        type="text"
                        value={activeSlide.title}
                        onChange={(e) =>
                          updateActiveSlide((s) => ({ ...s, title: e.target.value }))
                        }
                        className="w-full rounded bg-slate-900 border border-slate-300/20 px-2.5 py-1.5 text-xs text-slate-100"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] text-slate-400">Narrative Lead</span>
                      <textarea
                        rows={3}
                        value={activeSlide.narrative}
                        onChange={(e) =>
                          updateActiveSlide((s) => ({ ...s, narrative: e.target.value }))
                        }
                        className="w-full rounded bg-slate-900 border border-slate-300/20 px-2.5 py-1.5 text-xs text-slate-100 resize-none"
                      />
                    </label>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-slate-400">Supporting Points</span>
                        <button
                          type="button"
                          onClick={() =>
                            updateActiveSlide((s) => ({
                              ...s,
                              bullets: [...s.bullets, 'New supporting point'],
                            }))
                          }
                          className="text-[11px] text-cyan-300 hover:text-cyan-200 cursor-pointer"
                        >
                          + Add Point
                        </button>
                      </div>
                      {activeSlide.bullets.map((b, idx) => (
                        <div key={idx} className="flex items-center gap-1">
                          <input
                            type="text"
                            value={b}
                            onChange={(e) =>
                              updateActiveSlide((s) => ({
                                ...s,
                                bullets: s.bullets.map((item, i) =>
                                  i === idx ? e.target.value : item
                                ),
                              }))
                            }
                            className="flex-1 rounded bg-slate-900 border border-slate-300/20 px-2 py-1 text-xs text-slate-100"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateActiveSlide((s) => ({
                                ...s,
                                bullets: s.bullets.filter((_, i) => i !== idx),
                              }))
                            }
                            aria-label="Remove bullet"
                            className="p-1 text-slate-400 hover:text-rose-300 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <label className="block space-y-1">
                      <span className="text-[11px] text-slate-400">Speaker Notes</span>
                      <textarea
                        rows={2}
                        value={activeSlide.speakerNotes || ''}
                        onChange={(e) =>
                          updateActiveSlide((s) => ({ ...s, speakerNotes: e.target.value }))
                        }
                        className="w-full rounded bg-slate-900 border border-slate-300/20 px-2.5 py-1.5 text-xs text-slate-100 resize-none"
                      />
                    </label>
                  </>
                )}

                {focusSection === 'style' && (
                  <>
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                        <LayoutTemplate className="w-3.5 h-3.5" />
                        <span>Slide Layout</span>
                      </div>
                      <div className="space-y-1">
                        {LAYOUT_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            title={opt.tip}
                            onClick={() => updateActiveSlide((s) => ({ ...s, layout: opt.id }))}
                            className={`w-full text-left px-2.5 py-1.5 rounded border text-xs cursor-pointer ${
                              activeSlide.layout === opt.id
                                ? 'bg-cyan-500/20 border-cyan-400/50 text-white'
                                : 'bg-slate-900 border-slate-200/10 text-slate-300 hover:border-slate-300/30'
                            }`}
                          >
                            <div className="font-medium">{opt.label}</div>
                            <div className="text-[10px] text-slate-400">{opt.tip}</div>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                        <Palette className="w-3.5 h-3.5" />
                        <span>Deck Color Palette</span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(Object.keys(DECK_THEMES) as DeckThemeId[]).map((id) => {
                          const t = DECK_THEMES[id];
                          return (
                            <button
                              key={id}
                              type="button"
                              title={t.description}
                              onClick={() => commitDeckChange((d) => ({ ...d, theme: id }))}
                              className={`p-2 rounded border text-left cursor-pointer ${
                                deck.theme === id
                                  ? 'border-cyan-400 bg-cyan-500/15'
                                  : 'border-slate-200/15 bg-slate-900 hover:border-slate-300/35'
                              }`}
                            >
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="w-3 h-3 rounded-full border border-white/25"
                                  style={{ backgroundColor: t.canvasBg }}
                                />
                                <span
                                  className="w-3 h-3 rounded-full"
                                  style={{ backgroundColor: t.accentHex }}
                                />
                              </div>
                              <div className="text-[11px] font-medium text-slate-100 mt-1">
                                {t.name}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                        <Type className="w-3.5 h-3.5" />
                        <span>Typography Pairing</span>
                      </div>
                      {(Object.keys(DECK_FONTS) as DeckFontId[]).map((fid) => (
                        <button
                          key={fid}
                          type="button"
                          title={DECK_FONTS[fid].description}
                          onClick={() => commitDeckChange((d) => ({ ...d, font: fid }))}
                          className={`w-full text-left px-2.5 py-1.5 rounded border text-xs cursor-pointer ${
                            deck.font === fid
                              ? 'bg-cyan-500/20 border-cyan-400/50 text-white'
                              : 'bg-slate-900 border-slate-200/10 text-slate-300'
                          }`}
                        >
                          {DECK_FONTS[fid].label}
                        </button>
                      ))}
                    </div>

                    <div className="pt-2 border-t border-slate-200/10 space-y-1.5">
                      <div className="text-[11px] text-slate-400">Slide Visual Artifact</div>
                      {activeSlide.visualArtifact ? (
                        <div className="rounded border border-emerald-400/30 bg-emerald-950/20 p-2 flex items-center justify-between gap-2">
                          <span className="text-[11px] text-emerald-200 truncate">
                            {activeSlide.visualArtifact.title}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateActiveSlide((s) => ({ ...s, visualArtifact: undefined }))
                            }
                            className="text-[11px] text-rose-300 hover:text-rose-200 cursor-pointer shrink-0"
                          >
                            Remove
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setShowSandboxHost(true)}
                          className="w-full py-1.5 rounded border border-slate-300/20 bg-slate-900 hover:border-cyan-400/50 text-xs text-cyan-200 cursor-pointer"
                        >
                          Generate Visual in Sandbox Host
                        </button>
                      )}
                    </div>
                  </>
                )}

                {focusSection === 'motion' && (
                  <>
                    <div className="space-y-1.5">
                      <span className="text-[11px] text-slate-400">Slide Transition</span>
                      {TRANSITION_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          title={opt.tip}
                          onClick={() =>
                            updateActiveSlide((s) => ({ ...s, transition: opt.id }))
                          }
                          className={`w-full text-left px-2.5 py-1.5 rounded border text-xs cursor-pointer ${
                            activeSlide.transition === opt.id
                              ? 'bg-cyan-500/20 border-cyan-400/50 text-white'
                              : 'bg-slate-900 border-slate-200/10 text-slate-300'
                          }`}
                        >
                          <span className="font-medium">{opt.label}</span>
                          <span className="block text-[10px] text-slate-400">{opt.tip}</span>
                        </button>
                      ))}
                    </div>

                    <div className="pt-2 border-t border-slate-200/10 space-y-1.5">
                      <span className="text-[11px] text-slate-400">Slide Ordering &amp; Actions</span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleMoveSlide(-1)}
                          disabled={activeSlideIndex === 0}
                          className="inline-flex items-center justify-center gap-1 py-1.5 rounded bg-slate-900 border border-slate-300/15 text-xs text-slate-200 disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                          <span>Move Up</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveSlide(1)}
                          disabled={activeSlideIndex >= deck.slides.length - 1}
                          className="inline-flex items-center justify-center gap-1 py-1.5 rounded bg-slate-900 border border-slate-300/15 text-xs text-slate-200 disabled:opacity-35 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                          <span>Move Down</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleDuplicateSlide}
                          className="inline-flex items-center justify-center gap-1 py-1.5 rounded bg-slate-900 border border-slate-300/15 text-xs text-slate-200 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Duplicate</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleDeleteSlide}
                          disabled={deck.slides.length <= 1}
                          className="inline-flex items-center justify-center gap-1 py-1.5 rounded bg-rose-950/40 border border-rose-500/30 text-xs text-rose-200 disabled:opacity-35 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </aside>
          )}

          {/* Optional Docked Isolated Sandbox Host */}
          {showSandboxHost && activeSlide && (
            <div className="w-80 sm:w-96 shrink-0 h-full overflow-hidden">
              <PresentationSandboxHost
                activeSlideTitle={activeSlide.title}
                onAttachArtifactToSlide={handleAttachSandboxVisual}
              />
            </div>
          )}
        </section>
      </div>

      {/* Fullscreen Presentation Slideshow Mode */}
      {isPresenting && activeSlide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Presentation Slideshow Preview"
          className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-xl flex flex-col p-4 sm:p-8"
        >
          <div className="flex items-center justify-between gap-4 pb-3 text-xs text-slate-300">
            <span className="font-semibold text-white">{deck.title}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (activeSlideIndex > 0) setSelectedSlideId(deck.slides[activeSlideIndex - 1].id);
                }}
                disabled={activeSlideIndex === 0}
                className="px-3 py-1 rounded bg-slate-800 text-slate-200 disabled:opacity-35 cursor-pointer"
              >
                Previous
              </button>
              <span className="font-mono tabular-nums">
                {activeSlideIndex + 1} / {deck.slides.length}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (activeSlideIndex < deck.slides.length - 1) {
                    setSelectedSlideId(deck.slides[activeSlideIndex + 1].id);
                  }
                }}
                disabled={activeSlideIndex >= deck.slides.length - 1}
                className="px-3 py-1 rounded bg-slate-800 text-slate-200 disabled:opacity-35 cursor-pointer"
              >
                Next
              </button>
              <button
                type="button"
                onClick={() => setIsPresenting(false)}
                className="px-3 py-1 rounded bg-cyan-500 text-slate-950 font-semibold cursor-pointer"
              >
                Exit
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 flex items-center justify-center">
            <div className="w-full max-w-5xl">
              <SlideRenderer
                slide={activeSlide}
                themeId={deck.theme}
                fontId={deck.font}
                slideIndex={activeSlideIndex}
                totalSlides={deck.slides.length}
                isPresenting
              />
            </div>
          </div>

          {activeSlide.speakerNotes && (
            <div className="pt-3 text-center text-xs text-slate-400">
              Notes: {activeSlide.speakerNotes}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
