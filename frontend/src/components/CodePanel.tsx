import React, { useState } from 'react';
import {
  Code,
  FileText,
  TestTube2,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import type { Task, GraphNodeData } from '../types';

interface CodePanelProps {
  task: Task | null;
  customCode?: string;
  isCustomMode: boolean;
  selectedNodeData?: GraphNodeData | null;
  onCopyNotice?: () => void;
}

export const CodePanel: React.FC<CodePanelProps> = ({
  task,
  customCode,
  isCustomMode,
  selectedNodeData,
  onCopyNotice,
}) => {
  const [activeTab, setActiveTab] = useState<'solution' | 'prompt' | 'test' | 'full'>('solution');
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  // Determine current code to display
  let currentCode = '';
  if (isCustomMode) {
    currentCode = customCode || '';
  } else if (task) {
    if (activeTab === 'solution') {
      currentCode = task.canonical_solution;
    } else if (activeTab === 'prompt') {
      currentCode = task.prompt;
    } else if (activeTab === 'test') {
      currentCode = task.test;
    } else {
      currentCode = task.full_code;
    }
  }

  const lines = currentCode.split('\n');

  // Node highlight range (line numbers in nodeData are 1-based)
  const highlightStart = selectedNodeData?.lineStart;
  const highlightEnd = selectedNodeData?.lineEnd;

  const handleCopy = () => {
    if (!currentCode) return;
    navigator.clipboard.writeText(currentCode);
    setCopied(true);
    if (onCopyNotice) onCopyNotice();
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className={`border-l border-slate-800 bg-slate-950 flex flex-col transition-all duration-300 z-10 select-none ${
        isCollapsed
          ? 'w-12'
          : isExpanded
          ? 'w-[520px]'
          : 'w-[380px]'
      }`}
    >
      {/* Header bar */}
      <div className="h-10 px-3 border-b border-slate-800 flex items-center justify-between bg-slate-900/60 shrink-0">
        {!isCollapsed && (
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {!isCustomMode ? (
              <>
                <button
                  onClick={() => setActiveTab('solution')}
                  className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors ${
                    activeTab === 'solution'
                      ? 'bg-slate-800 text-sky-400'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Code className="h-3 w-3" />
                  Çözüm
                </button>
                <button
                  onClick={() => setActiveTab('prompt')}
                  className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors ${
                    activeTab === 'prompt'
                      ? 'bg-slate-800 text-sky-400'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <FileText className="h-3 w-3" />
                  Docstring
                </button>
                <button
                  onClick={() => setActiveTab('test')}
                  className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors ${
                    activeTab === 'test'
                      ? 'bg-slate-800 text-sky-400'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <TestTube2 className="h-3 w-3" />
                  Testler
                </button>
              </>
            ) : (
              <span className="text-xs font-medium text-slate-300 flex items-center gap-1">
                <Code className="h-3 w-3 text-sky-400" />
                Özel Kod Görüntüleyici
              </span>
            )}
          </div>
        )}

        {/* Action icons */}
        <div className="flex items-center gap-1 ml-auto">
          {!isCollapsed && (
            <>
              <button
                onClick={handleCopy}
                className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                title="Kodu Kopyala"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>

              <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                title={isExpanded ? 'Paneli Daralt' : 'Paneli Genişlet'}
              >
                {isExpanded ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
              </button>
            </>
          )}

          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            title={isCollapsed ? 'Paneli Aç' : 'Paneli Gizle'}
          >
            {isCollapsed ? (
              <ChevronDown className="h-3.5 w-3.5 rotate-90" />
            ) : (
              <ChevronUp className="h-3.5 w-3.5 rotate-90" />
            )}
          </button>
        </div>
      </div>

      {/* Code Display with line numbering */}
      {!isCollapsed ? (
        <div className="flex-1 overflow-auto bg-slate-950 p-2 font-mono text-[11px] select-text">
          {lines.map((line, idx) => {
            const lineNum = idx + 1;
            const isHighlighted =
              highlightStart !== undefined &&
              highlightEnd !== undefined &&
              lineNum >= highlightStart &&
              lineNum <= highlightEnd;

            return (
              <div
                key={idx}
                className={`flex items-start gap-3 py-0.5 px-2 rounded font-mono transition-colors ${
                  isHighlighted
                    ? 'bg-sky-950/80 text-sky-200 border-l-2 border-sky-400 shadow-sm'
                    : 'text-slate-300 hover:bg-slate-900/50'
                }`}
              >
                <span
                  className={`w-6 shrink-0 text-right select-none ${
                    isHighlighted ? 'text-sky-400 font-bold' : 'text-slate-600'
                  }`}
                >
                  {lineNum}
                </span>
                <span className="whitespace-pre flex-1 leading-5">
                  {line || ' '}
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center pt-4">
          <span
            style={{ writingMode: 'vertical-rl' }}
            className="text-xs text-slate-500 font-medium tracking-widest uppercase"
          >
            Kod Paneli
          </span>
        </div>
      )}
    </div>
  );
};
