import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Code2,
  Copy,
  Check,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import type { Task, GraphNodeData } from '../types';
import { highlightPythonCode } from '../utils/pythonHighlight';

interface CodePanelProps {
  task: Task | null;
  customCode?: string;
  isCustomMode: boolean;
  selectedNodeData?: GraphNodeData | null;
  onCopyNotice?: () => void;
}

const TABS: Array<{ id: 'full' | 'solution' | 'prompt' | 'test'; label: string }> = [
  { id: 'full', label: 'Tam Kod' },
  { id: 'solution', label: 'Çözüm' },
  { id: 'prompt', label: 'Prompt' },
  { id: 'test', label: 'Testler' },
];

const btnBase = 'active:scale-[0.97] transition-colors duration-150 focus-ring';

export const CodePanel: React.FC<CodePanelProps> = ({
  task,
  customCode,
  isCustomMode,
  selectedNodeData,
  onCopyNotice,
}) => {
  const [activeTab, setActiveTab] = useState<'full' | 'solution' | 'prompt' | 'test'>('full');
  const [isExpanded, setIsExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const highlightedLineRef = useRef<HTMLDivElement | null>(null);

  let currentCode = '';
  if (isCustomMode) {
    currentCode = customCode || '';
  } else if (task) {
    if (activeTab === 'full') {
      currentCode = task.full_code;
    } else if (activeTab === 'solution') {
      currentCode = task.canonical_solution;
    } else if (activeTab === 'prompt') {
      currentCode = task.prompt;
    } else {
      currentCode = task.test;
    }
  }

  const canHighlight = isCustomMode || activeTab === 'full';
  const highlightStart = canHighlight ? selectedNodeData?.lineStart : undefined;
  const highlightEnd = canHighlight ? selectedNodeData?.lineEnd : undefined;

  useEffect(() => {
    if (highlightStart !== undefined && highlightedLineRef.current) {
      highlightedLineRef.current.scrollIntoView({
        block: 'center',
        behavior: 'smooth',
      });
    }
  }, [highlightStart, highlightEnd, activeTab]);

  const highlightedLines = useMemo(() => highlightPythonCode(currentCode), [currentCode]);

  const handleCopy = async () => {
    if (!currentCode || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(currentCode);
      setCopied(true);
      if (onCopyNotice) onCopyNotice();
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <aside
      aria-label="Kaynak Kod Görüntüleyici"
      className={`border-l border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex flex-col transition-[width] duration-200 z-10 select-none shrink-0 ${
        isExpanded ? 'w-[490px]' : 'w-[376px]'
      }`}
    >
      {/* Top Tab & Action Bar */}
      <div className="h-11 px-2.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 shrink-0">
        {!isCustomMode ? (
          <div
            role="tablist"
            aria-label="Kod sekmeleri"
            className="flex items-center gap-0.5 rounded-lg bg-[var(--bg-subtle)] p-0.5 border border-[var(--border-subtle)] min-w-0"
          >
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium whitespace-nowrap shrink-0 ${btnBase} ${
                  activeTab === tab.id
                    ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] shadow-xs border border-[var(--accent-border)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)] pl-1">
            <Code2 className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>Özel Python Kodu</span>
          </div>
        )}

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            aria-label="Kodu kopyala"
            title="Kodu Kopyala"
            className={`p-1.5 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] ${btnBase}`}
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-[var(--sem-good)]" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setIsExpanded((v) => !v)}
            aria-label={isExpanded ? 'Kod panelini daralt' : 'Kod panelini genişlet'}
            title={isExpanded ? 'Daralt' : 'Genişlet'}
            className={`p-1.5 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] ${btnBase}`}
          >
            {isExpanded ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Code Lines */}
      <div
        role="region"
        aria-label="Kaynak kod satırları"
        className="flex-1 overflow-auto bg-[var(--bg-code)] py-2.5 font-mono text-[12px] select-text focus-ring"
      >
        {highlightedLines.map((tokens, idx) => {
          const lineNum = idx + 1;
          const isHighlighted =
            highlightStart !== undefined &&
            highlightEnd !== undefined &&
            lineNum >= highlightStart &&
            lineNum <= highlightEnd;
          const isFirstHighlighted = isHighlighted && lineNum === highlightStart;

          return (
            <div
              key={idx}
              ref={isFirstHighlighted ? highlightedLineRef : undefined}
              style={{
                borderLeftColor: isHighlighted ? 'var(--accent)' : 'transparent',
                backgroundColor: isHighlighted ? 'var(--accent-soft-bg)' : undefined,
              }}
              className={`flex items-start gap-3 py-[2px] px-3 transition-colors duration-150 border-l-2 ${
                isHighlighted ? '' : 'hover:bg-[var(--bg-hover)]/40'
              }`}
            >
              <span
                className="w-6 shrink-0 text-right select-none tabular-nums text-[11px] leading-[1.6]"
                style={{
                  color: isHighlighted ? 'var(--accent-text)' : 'var(--text-muted)',
                  fontWeight: isHighlighted ? 600 : 400,
                }}
              >
                {lineNum}
              </span>
              <span className="whitespace-pre text-[var(--text-primary)] leading-[1.6] pr-4">
                {tokens}
              </span>
            </div>
          );
        })}
      </div>

      {/* Footer Status Strip */}
      <div className="h-7 px-3 border-t border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex items-center justify-between text-[10.5px] text-[var(--text-muted)] font-mono tabular-nums shrink-0">
        <span>Python · {highlightedLines.length} satır</span>
        {highlightStart !== undefined ? (
          <span style={{ color: 'var(--accent-text)' }} className="font-medium">
            Seçili: L{highlightStart}
            {highlightEnd && highlightEnd !== highlightStart ? `–${highlightEnd}` : ''}
          </span>
        ) : (
          <span>
            {!isCustomMode && activeTab !== 'full'
              ? 'Satır vurgusu: Tam Kod'
              : 'Düğüm seçilmedi'}
          </span>
        )}
      </div>
    </aside>
  );
};
