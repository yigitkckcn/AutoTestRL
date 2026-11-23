import React, { useState, useMemo } from 'react';
import {
  Search,
  Code,
  Sparkles,
  Play,
  RotateCcw,
  BookOpen,
  Filter,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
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
    name: 'Özyinelemeli Faktöriyel (Factorial)',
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

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      const matchesSearch =
        task.entry_point.toLowerCase().includes(searchQuery.toLowerCase()) ||
        task.task_id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        task.docstring.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesDifficulty =
        difficultyFilter === 'Tümü' || task.difficulty === difficultyFilter;

      return matchesSearch && matchesDifficulty;
    });
  }, [tasks, searchQuery, difficultyFilter]);

  return (
    <aside className="w-80 border-r border-slate-800 bg-slate-950 flex flex-col shrink-0 h-full select-none">
      {/* Navigation Tabs */}
      <div className="p-3 border-b border-slate-800 bg-slate-900/40">
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-900 p-1 border border-slate-800">
          <button
            onClick={() => onModeSwitch(false)}
            className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-medium transition-all ${
              !isCustomMode
                ? 'bg-slate-800 text-sky-400 shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            HumanEval ({tasks.length})
          </button>
          <button
            onClick={() => onModeSwitch(true)}
            className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-medium transition-all ${
              isCustomMode
                ? 'bg-slate-800 text-sky-400 shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Code className="h-3.5 w-3.5" />
            Özel Python Kodu
          </button>
        </div>
      </div>

      {!isCustomMode ? (
        // HumanEval Explorer
        <div className="flex flex-col flex-1 overflow-hidden">
          {/* Search & Filter */}
          <div className="p-3 border-b border-slate-800/80 space-y-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-500" />
              <input
                type="text"
                placeholder="Görev veya fonksiyon ara..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-lg bg-slate-900 border border-slate-800 pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-2.5 text-slate-500 hover:text-slate-300 text-xs"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1 text-[11px] text-slate-400">
                <Filter className="h-3 w-3" /> Zorluk:
              </span>
              <div className="flex items-center gap-1">
                {(['Tümü', 'Kolay', 'Orta', 'Zor'] as const).map((diff) => (
                  <button
                    key={diff}
                    onClick={() => setDifficultyFilter(diff)}
                    className={`px-2 py-0.5 rounded text-[10px] font-medium transition-colors ${
                      difficultyFilter === diff
                        ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                        : 'bg-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {diff}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Task List */}
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {filteredTasks.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Arama kriterine uygun görev bulunamadı.
              </div>
            ) : (
              filteredTasks.map((task) => {
                const isSelected = activeTask?.task_id === task.task_id;
                return (
                  <button
                    key={task.task_id}
                    onClick={() => onSelectTask(task)}
                    className={`w-full text-left p-2.5 rounded-lg border transition-all flex flex-col gap-1.5 ${
                      isSelected
                        ? 'bg-sky-950/40 border-sky-500/60 shadow-md shadow-sky-950/30 ring-1 ring-sky-500/30'
                        : 'bg-slate-900/50 border-slate-800/80 hover:bg-slate-900 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-slate-100 flex items-center gap-1.5 truncate">
                        {isSelected && (
                          <CheckCircle2 className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                        )}
                        {task.entry_point}
                      </span>
                      <span className="font-mono text-[10px] text-slate-500 shrink-0">
                        {task.task_id}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[10px]">
                      <span
                        className={`px-1.5 py-0.2 rounded font-medium ${
                          task.difficulty === 'Kolay'
                            ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/30'
                            : task.difficulty === 'Orta'
                            ? 'bg-amber-950 text-amber-300 border border-amber-500/30'
                            : 'bg-rose-950 text-rose-300 border border-rose-500/30'
                        }`}
                      >
                        {task.difficulty}
                      </span>

                      <div className="flex items-center gap-2 text-slate-400 font-mono">
                        <span>V(G): {task.complexity}</span>
                        <span>•</span>
                        <span>{task.loc} satır</span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      ) : (
        // Custom Code Editor
        <div className="flex flex-col flex-1 overflow-hidden p-3 space-y-3">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-slate-200 flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                Hazır Şablonlar (Presets)
              </span>
            </div>
            <div className="grid grid-cols-1 gap-1">
              {CODE_PRESETS.map((preset, idx) => (
                <button
                  key={idx}
                  onClick={() => onCustomCodeChange(preset.code)}
                  className="w-full text-left px-2 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 truncate transition-colors"
                >
                  {preset.name}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between mb-1 text-xs text-slate-400">
              <span>Python Kaynak Kodu:</span>
              <button
                onClick={() => onCustomCodeChange('')}
                className="text-[10px] text-slate-500 hover:text-slate-300 flex items-center gap-1"
              >
                <RotateCcw className="h-2.5 w-2.5" /> Temizle
              </button>
            </div>
            <textarea
              value={customCode}
              onChange={(e) => onCustomCodeChange(e.target.value)}
              placeholder="Python fonksiyon kodunu buraya yapıştırın veya yazın..."
              className="flex-1 w-full rounded-lg bg-slate-900 border border-slate-800 p-2.5 font-mono text-xs text-slate-200 placeholder-slate-600 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500 resize-none overflow-y-auto leading-relaxed"
              spellCheck={false}
            />
          </div>

          {errorMessage && (
            <div className="rounded-lg bg-rose-950/50 border border-rose-500/40 p-2.5 flex items-start gap-2 text-rose-300 text-xs">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
              <div className="leading-tight break-all">{errorMessage}</div>
            </div>
          )}

          <button
            onClick={onAnalyzeCustomCode}
            disabled={isAnalyzing || !customCode.trim()}
            className="w-full py-2 px-3 rounded-lg bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 text-white font-semibold text-xs shadow-lg shadow-sky-600/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-all"
          >
            {isAnalyzing ? (
              <>
                <div className="h-3.5 w-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Grafik Çıkarılıyor...
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                Grafiği Oluştur / Güncelle
              </>
            )}
          </button>

          <div className="rounded-lg bg-slate-900/60 p-2 border border-slate-800 text-[11px] text-slate-400 flex items-start gap-1.5">
            <HelpCircle className="h-3.5 w-3.5 text-sky-400 mt-0.5 shrink-0" />
            <p>
              Yazdığınız Python kodu anında AST ve CFG düğümlerine ayrıştırılır ve V(G) karmaşıklığı hesaplanır.
            </p>
          </div>
        </div>
      )}
    </aside>
  );
};
