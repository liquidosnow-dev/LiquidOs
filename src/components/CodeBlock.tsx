import React, { useState, useEffect } from 'react';
import Prism from 'prismjs';
import 'prismjs/components/prism-javascript';
import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-css';
import 'prismjs/components/prism-json';
import 'prismjs/components/prism-markup';
import { Check, Copy, Play, Download, WrapText } from 'lucide-react';
import { Button } from './ui/Button';

interface CodeBlockProps {
  code: string;
  language?: string;
  filepath?: string;
  onRunInCanvas?: (code: string, language?: string, filepath?: string) => void;
  onApplyToFile?: (filepath: string, code: string) => void;
}

export const CodeBlock: React.FC<CodeBlockProps> = ({
  code,
  language = 'html',
  filepath,
  onRunInCanvas,
  onApplyToFile,
}) => {
  const lines = (code || '').trim().split('\n');
  const [copied, setCopied] = useState(false);
  const [launchedCanvas, setLaunchedCanvas] = useState(false);
  const [isExpanded, setIsExpanded] = useState(lines.length <= 40);
  const [wrapLines, setWrapLines] = useState(false);

  useEffect(() => {
    try {
      Prism.highlightAll();
    } catch {
      // Ignore Prism highlighting failures in constrained runtimes
    }
  }, [code, language, isExpanded, wrapLines]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard unavailability
    }
  };

  const handleDownload = () => {
    const filename = filepath || `code.${language === 'javascript' ? 'js' : language}`;
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRunClick = () => {
    if (!onRunInCanvas) return;
    onRunInCanvas(code, language, filepath);
    setLaunchedCanvas(true);
    window.setTimeout(() => setLaunchedCanvas(false), 1200);
  };

  const displayedLines = isExpanded ? lines : lines.slice(0, 30);

  return (
    <div className="my-3 rounded-xl border border-slate-800 bg-slate-950 overflow-hidden shadow-lg font-mono text-xs w-full max-w-full min-w-0">
      {/* Top Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-slate-900/95 border-b border-slate-800 text-slate-300">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span className="w-2 h-2 rounded-full bg-amber-400/80 shrink-0" aria-hidden="true" />
          <span className="w-2 h-2 rounded-full bg-cyan-400/80 shrink-0" aria-hidden="true" />
          <span className="w-2 h-2 rounded-full bg-fuchsia-400/80 shrink-0" aria-hidden="true" />
          {filepath ? (
            <span className="font-semibold text-slate-200 ml-1 text-xs truncate">{filepath}</span>
          ) : (
            <span className="text-slate-400 uppercase text-[11px] tracking-wider ml-1 truncate">
              {language}
            </span>
          )}
          <span className="text-slate-500 text-[11px] hidden sm:inline shrink-0 tabular-nums">
            · {lines.length} lines
          </span>
        </div>

        <div className="flex items-center gap-1.5 font-sans shrink-0">
          <Button
            variant={wrapLines ? 'primary' : 'ghost'}
            size="xs"
            onClick={() => setWrapLines((w) => !w)}
            leftIcon={<WrapText className="w-3 h-3" />}
            title={wrapLines ? 'Disable line wrapping' : 'Wrap long lines'}
            aria-pressed={wrapLines}
          >
            Wrap
          </Button>

          {onRunInCanvas && (
            <Button
              variant={launchedCanvas ? 'accent' : 'primary'}
              size="xs"
              onClick={handleRunClick}
              leftIcon={
                launchedCanvas ? (
                  <Check className="w-3 h-3 text-emerald-300" />
                ) : (
                  <Play className="w-3 h-3 text-cyan-300" />
                )
              }
              title="Run in Live Preview Canvas"
            >
              {launchedCanvas ? 'Opened' : 'Run'}
            </Button>
          )}

          {onApplyToFile && filepath && (
            <Button
              variant="secondary"
              size="xs"
              onClick={() => onApplyToFile(filepath, code)}
              title="Apply changes to project workspace"
            >
              Apply
            </Button>
          )}

          <Button
            variant="secondary"
            size="xs"
            onClick={handleCopy}
            leftIcon={
              copied ? (
                <Check className="w-3 h-3 text-emerald-400" />
              ) : (
                <Copy className="w-3 h-3 text-slate-400" />
              )
            }
            title="Copy to clipboard"
          >
            {copied ? 'Copied' : 'Copy'}
          </Button>

          <Button
            variant="secondary"
            size="xs"
            onClick={handleDownload}
            aria-label="Download file"
            title="Download file"
            className="px-2"
          >
            <Download className="w-3 h-3" />
          </Button>
        </div>
      </div>

      {/* Code with Line Numbers in unified scroll area */}
      <div className="relative flex overflow-x-auto max-h-80 overflow-y-auto p-3 text-xs leading-5 bg-slate-950 min-w-0">
        <div
          aria-hidden="true"
          className="select-none text-slate-600 text-right pr-3 border-r border-slate-800 shrink-0 font-mono text-[11px] tabular-nums"
        >
          {displayedLines.map((_, i) => (
            <div key={i}>{i + 1}</div>
          ))}
        </div>

        <pre
          className={`pl-3 text-slate-200 font-mono text-[12px] flex-1 bg-transparent overflow-visible min-w-0 ${
            wrapLines ? 'whitespace-pre-wrap break-words' : 'whitespace-pre'
          }`}
        >
          <code className={`language-${language} bg-transparent`}>
            {isExpanded
              ? code
              : displayedLines.join('\n') + '\n// ... ' + (lines.length - 30) + ' more lines'}
          </code>
        </pre>
      </div>

      {lines.length > 30 && (
        <div className="px-3 py-1.5 bg-slate-900 border-t border-slate-800 text-center">
          <Button
            variant="ghost"
            size="xs"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="text-cyan-400 hover:text-cyan-300"
          >
            {isExpanded ? 'Collapse Code' : `Expand Full Code (${lines.length} lines)`}
          </Button>
        </div>
      )}
    </div>
  );
};
