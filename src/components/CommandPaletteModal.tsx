import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CornerDownLeft, Search, X } from 'lucide-react';
import {
  buildCommandPaletteCatalog,
  searchCommandPalette,
  type CommandCategory,
  type CommandPaletteItem,
} from '../utils/focusShellState';

export interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExecute: (item: CommandPaletteItem) => void;
  operatingMode: 'air_gapped' | 'cloud_opt_in';
}

const CATEGORY_ORDER: CommandCategory[] = ['Presets', 'Actions', 'Views', 'Corpora'];

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  isOpen,
  onClose,
  onExecute,
  operatingMode,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const catalog = useMemo(() => buildCommandPaletteCatalog(), []);
  const results = useMemo(() => searchCommandPalette(catalog, query), [catalog, query]);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setActiveIndex(0);
    const id = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(id);
  }, [isOpen]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((idx) => (results.length > 0 ? (idx + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((idx) => (results.length > 0 ? (idx - 1 + results.length) % results.length : 0));
      } else if (e.key === 'Enter' && results[activeIndex]) {
        e.preventDefault();
        onExecute(results[activeIndex]);
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeIndex, isOpen, onClose, onExecute, results]);

  if (!isOpen) return null;

  const grouped = CATEGORY_ORDER.map((category) => ({
    category,
    entries: results.filter((item) => item.category === category),
  })).filter((g) => g.entries.length > 0);

  let runningIndex = -1;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-start justify-center pt-[12vh] px-4 bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      data-testid="command-palette-modal"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl rounded-xl border border-slate-700/80 bg-[#0b101d] shadow-[0_28px_80px_-16px_rgba(0,0,0,0.9)] overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-800/80">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to view, switch layout preset, run sweep, or search corpora..."
            data-testid="command-palette-input"
            className="w-full bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="text-slate-400 hover:text-slate-200 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[52vh] overflow-y-auto py-2">
          {grouped.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-slate-500">
              No matching commands or foundation corpora for &ldquo;{query}&rdquo;.
            </p>
          ) : (
            grouped.map((group) => (
              <div key={group.category} className="mb-2 last:mb-0">
                <div className="px-4 py-1 text-[11px] font-medium text-slate-500">
                  {group.category}
                </div>
                {group.entries.map((item) => {
                  runningIndex += 1;
                  const idx = runningIndex;
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => {
                        onExecute(item);
                        onClose();
                      }}
                      className={`w-full px-4 py-2 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                        isActive ? 'bg-cyan-500/12 text-white' : 'text-slate-300 hover:bg-slate-900/70'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate">{item.title}</div>
                        <div className="text-[11px] text-slate-500 truncate">{item.subtitle}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-[11px] text-slate-500 font-mono">
                        {item.shortcut && <span>{item.shortcut}</span>}
                        {isActive && <CornerDownLeft className="w-3.5 h-3.5 text-cyan-300" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between px-4 py-2 border-t border-slate-800/80 text-[11px] text-slate-500">
          <span>Use Arrow keys to navigate · Enter to run · Esc to close</span>
          <span className="tabular-nums">
            {operatingMode === 'air_gapped' ? 'Air-Gapped ($0.00)' : 'Cloud Opt-In'}
          </span>
        </div>
      </div>
    </div>
  );
};
