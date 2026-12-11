import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Search,
  Code2,
  Play,
  RotateCcw,
  BookOpen,
  AlertCircle,
  X,
  Inbox,
} from 'lucide-react';
import type { Task } from '../types';

interface SidebarProps {
  tasks: Task[];
  activeTask: Task | null;
  onSelectTask: (task: Task) => void;
  customCode: string;
  onCustomCodeChange: (code: string) => void;
  onAnalyzeCustomCode: () => void;
  isCustomMode: boolean;
  onModeSwitch: (isCustom: boolean) => void;
  isAnalyzing: boolean;
  errorMessage?: string | null;
}

const CODE_PRESETS = [
  {
    name: 'İki Eleman Arası Mesafe (HumanEval/0)',
    code: `def has_close_elements(numbers: list, threshold: float) -> bool:
    for idx, elem in enumerate(numbers):
        for idx2, elem2 in enumerate(numbers):
            if idx != idx2:
                distance = abs(elem - elem2)
                if distance < threshold:
                    return True
    return False`,
  },
  {
    name: 'İkili Arama (Binary Search)',
    code: `def binary_search(arr: list, target: int) -> int:
    left = 0
    right = len(arr) - 1
    while left <= right:
        mid = (left + right) // 2
        if arr[mid] == target:
            return mid
        elif arr[mid] < target:
            left = mid + 1
        else:
            right = mid - 1
    return -1`,
  },
  {
    name: 'Asal Sayı Kontrolü (Prime Check)',
    code: `def is_prime(n: int) -> bool:
    if n <= 1:
        return False
    for i in range(2, int(n ** 0.5) + 1):
        if n % i == 0:
            return False
    return True`,
  },
  {
    name: 'Faktöriyel Hesaplama (Factorial)',
    code: `def factorial(n: int) -> int:
    if n < 0:
        raise ValueError("Negatif değer verilemez")
    if n == 0 or n == 1:
        return 1
    result = 1
    for i in range(2, n + 1):
        result *= i
    return result`,
  },
];

const btnBase = 'active:scale-[0.98] transition-colors duration-150 focus-ring';

function getDifficultyColor(diff: string): { dot: string; text: string } {
  if (diff === 'Kolay') return { dot: 'var(--sem-good)', text: 'var(--sem-good-text)' };
  if (diff === 'Orta') return { dot: 'var(--sem-warn)', text: 'var(--sem-warn-text)' };
  return { dot: 'var(--sem-danger)', text: 'var(--sem-danger-text)' };
}

export const Sidebar: React.FC<SidebarProps> = ({
  tasks,
  activeTask,
  onSelectTask,
  customCode,
  onCustomCodeChange,
  onAnalyzeCustomCode,
  isCustomMode,
  onModeSwitch,
  isAnalyzing,
  errorMessage,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('Tümü');
  const [selectedPresetIdx, setSelectedPresetIdx] = useState<string>('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isCustomMode) onModeSwitch(false);
        setTimeout(() => searchInputRef.current?.focus(), 0);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCustomMode, onModeSwitch]);

  const filteredTasks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return tasks.filter((task) => {
      const matchesSearch =
        !query ||
        task.entry_point.toLowerCase().includes(query) ||
        task.task_id.toLowerCase().includes(query) ||
        task.docstring.toLowerCase().includes(query);

      const matchesDifficulty =
        difficultyFilter === 'Tümü' || task.difficulty === difficultyFilter;

      return matchesSearch && matchesDifficulty;
    });
  }, [tasks, searchQuery, difficultyFilter]);

  const handlePresetChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setSelectedPresetIdx(val);
    if (val !== '') {
      const preset = CODE_PRESETS[Number(val)];
      if (preset) {
        onCustomCodeChange(preset.code);
      }
    }
  };

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && customCode.trim() && !isAnalyzing) {
      e.preventDefault();
      onAnalyzeCustomCode();
    }
  };

  const customLineCount = customCode ? customCode.split('\n').length : 0;

  return (
    <aside
      aria-label="Görev ve Kod Seçimi"
      className="w-[272px] border-r border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex flex-col shrink-0 h-full select-none"
    >
      {/* Top Source Switcher */}
      <div className="p-2.5 border-b border-[var(--border-subtle)]">
        <div
          role="tablist"
          aria-label="Kaynak modu"
          className="grid grid-cols-2 gap-1 rounded-lg bg-[var(--bg-subtle)] p-0.5 border border-[var(--border-subtle)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!isCustomMode}
            onClick={() => onModeSwitch(false)}
            className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-medium ${btnBase} ${
              !isCustomMode
                ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] shadow-xs border border-[var(--accent-border)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 shrink-0" />
            <span>HumanEval</span>
            <span className="text-[10px] font-mono opacity-75 tabular-nums">
              {tasks.length}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isCustomMode}
            onClick={() => onModeSwitch(true)}
            className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-medium ${btnBase} ${
              isCustomMode
                ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] shadow-xs border border-[var(--accent-border)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
            }`}
          >
            <Code2 className="h-3.5 w-3.5 shrink-0" />
            <span>Özel Kod</span>
          </button>
        </div>
      </div>

      {!isCustomMode ? (
        <div className="flex flex-col flex-1 min-h-0">
          {/* Search & Filter */}
          <div className="p-2.5 border-b border-[var(--border-subtle)] space-y-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-muted)] pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                aria-label="Fonksiyon veya görev ara"
                placeholder="Görev veya fonksiyon ara..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] pl-8 pr-11 py-1.5 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-colors duration-150 focus:border-[var(--accent-border)] focus-ring"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Aramayı temizle"
                  className={`absolute right-1.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] h-6 w-6 flex items-center justify-center rounded ${btnBase}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono text-[var(--text-muted)] bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded">
                  ⌘K
                </kbd>
              )}
            </div>

            <div className="grid grid-cols-4 gap-0.5 rounded-lg bg-[var(--bg-subtle)] p-0.5 border border-[var(--border-subtle)]">
              {(['Tümü', 'Kolay', 'Orta', 'Zor'] as const).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  aria-pressed={difficultyFilter === diff}
                  onClick={() => setDifficultyFilter(diff)}
                  className={`py-1 rounded-md text-[11px] font-medium ${btnBase} ${
                    difficultyFilter === diff
                      ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] shadow-xs border border-[var(--accent-border)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                  }`}
                >
                  {diff}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between text-[10.5px] text-[var(--text-muted)] px-0.5 tabular-nums">
              <span>
                {filteredTasks.length === tasks.length
                  ? `${tasks.length} problem`
                  : `${filteredTasks.length} / ${tasks.length} eşleşme`}
              </span>
              {(searchQuery || difficultyFilter !== 'Tümü') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setDifficultyFilter('Tümü');
                  }}
                  className="text-[var(--accent-text)] hover:underline font-medium"
                >
                  Sıfırla
                </button>
              )}
            </div>
          </div>

          {/* Crisp Flat Task List */}
          <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-subtle)]">
            {filteredTasks.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-14 px-5 text-center">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] mb-3">
                  <Inbox className="h-4 w-4 text-[var(--text-muted)]" />
                </div>
                <p className="text-xs font-medium text-[var(--text-primary)]">
                  Eşleşen görev bulunamadı
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-1 leading-relaxed">
                  Farklı bir anahtar kelime veya zorluk seviyesi deneyin.
                </p>
              </div>
            ) : (
              filteredTasks.map((task) => {
                const isSelected = activeTask?.task_id === task.task_id;
                const taskNum = task.task_id.split('/')[1] ?? task.task_id;
                const cleanDoc = task.docstring
                  ? task.docstring.trim().replace(/\s+/g, ' ')
                  : 'Açıklama bulunmuyor';
                const diffColors = getDifficultyColor(task.difficulty);

                return (
                  <button
                    key={task.task_id}
                    type="button"
                    onClick={() => onSelectTask(task)}
                    style={{
                      borderLeftColor: isSelected ? 'var(--accent)' : 'transparent',
                      backgroundColor: isSelected ? 'var(--bg-active)' : undefined,
                    }}
                    className={`w-full text-left px-3 py-2.5 border-l-2 flex flex-col gap-1 transition-colors duration-100 focus-ring ${
                      isSelected ? '' : 'hover:bg-[var(--bg-hover)]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="font-mono text-[10px] tabular-nums shrink-0"
                          style={{
                            color: isSelected ? 'var(--accent-text)' : 'var(--text-muted)',
                          }}
                        >
                          #{taskNum.padStart(2, '0')}
                        </span>
                        <span className="font-mono text-[12px] font-medium truncate text-[var(--text-primary)]">
                          {task.entry_point}
                        </span>
                      </div>

                      <span
                        className="inline-flex items-center gap-1 text-[10px] font-medium shrink-0"
                        style={{ color: diffColors.text }}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: diffColors.dot }}
                        />
                        {task.difficulty}
                      </span>
                    </div>

                    <p className="text-[11px] text-[var(--text-secondary)] truncate pl-0.5 leading-snug">
                      {cleanDoc}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>
      ) : (
        /* Custom Code Tab */
        <div className="flex flex-col flex-1 min-h-0 p-3 space-y-3">
          <div className="space-y-1.5">
            <label
              htmlFor="preset-select"
              className="block text-[11px] font-medium text-[var(--text-secondary)]"
            >
              Hazır Şablon
            </label>
            <select
              id="preset-select"
              value={selectedPresetIdx}
              onChange={handlePresetChange}
              className="w-full rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] transition-colors duration-150 focus-ring"
            >
              <option value="">Şablon seçiniz...</option>
              {CODE_PRESETS.map((preset, idx) => (
                <option key={idx} value={idx}>
                  {preset.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="custom-code-editor"
                className="text-[11px] font-medium text-[var(--text-secondary)] flex items-center gap-1.5"
              >
                <span>Python Kodu</span>
                <span className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                  ({customLineCount} satır)
                </span>
              </label>
              <button
                type="button"
                onClick={() => {
                  onCustomCodeChange('');
                  setSelectedPresetIdx('');
                }}
                className={`text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1 px-1.5 py-0.5 rounded ${btnBase}`}
              >
                <RotateCcw className="h-3 w-3" />
                <span>Temizle</span>
              </button>
            </div>
            <textarea
              id="custom-code-editor"
              value={customCode}
              onChange={(e) => {
                onCustomCodeChange(e.target.value);
                if (selectedPresetIdx) setSelectedPresetIdx('');
              }}
              onKeyDown={handleTextareaKeyDown}
              placeholder="def ornek(x): ..."
              className="flex-1 w-full rounded-lg bg-[var(--bg-code)] border border-[var(--border-subtle)] p-2.5 font-mono text-[11.5px] text-[var(--text-primary)] placeholder-[var(--text-muted)] resize-none overflow-y-auto leading-relaxed transition-colors duration-150 focus:border-[var(--accent-border)] focus-ring"
              spellCheck={false}
            />
          </div>

          {errorMessage && (
            <div
              role="alert"
              style={{
                backgroundColor: 'var(--sem-danger-bg)',
                borderColor: 'var(--sem-danger-border)',
                color: 'var(--sem-danger-text)',
              }}
              className="rounded-lg border p-2.5 flex items-start gap-2 text-xs"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="leading-snug break-words">{errorMessage}</div>
            </div>
          )}

          <button
            type="button"
            onClick={onAnalyzeCustomCode}
            disabled={isAnalyzing || !customCode.trim()}
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--text-on-accent)',
            }}
            className={`w-full py-2 px-3 rounded-lg hover:opacity-92 font-semibold text-xs disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-xs ${btnBase}`}
          >
            {isAnalyzing ? (
              <>
                <div className="h-3.5 w-3.5 border-2 border-current/30 border-t-current rounded-full animate-spin" />
                <span>Analiz Ediliyor...</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Grafiği Oluştur</span>
                <kbd className="ml-1 rounded bg-black/15 px-1 py-0.5 text-[10px] font-mono">
                  Ctrl+↵
                </kbd>
              </>
            )}
          </button>
        </div>
      )}
    </aside>
  );
};
