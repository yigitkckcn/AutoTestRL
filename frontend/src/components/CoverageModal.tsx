import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  X,
  ShieldCheck,
  Play,
  Cpu,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Copy,
  Check,
  Download,
  FileCode2,
  FlaskConical,
  TrendingUp,
  Edit3,
  Loader2,
  Dna,
  Timer,
  FileCheck2,
} from 'lucide-react';
import type { CoverageAnalysisResponse } from '../types';
import { highlightPythonCode } from '../utils/pythonHighlight';
import { Story5QualityTab } from './Story5QualityTab';

export type CoverageModalTab = 'coverage' | 'tests' | 'rl' | 'quality' | 'editor';

interface CoverageModalProps {
  isOpen: boolean;
  activeTab: CoverageModalTab;
  onTabChange: (tab: CoverageModalTab) => void;
  onClose: () => void;
  defaultSourceCode: string;
  defaultTestCode: string;
  defaultEntryPoint?: string;
  taskTitle: string;
  result: CoverageAnalysisResponse | null;
  isLoading: boolean;
  error: string | null;
  onRunAnalysis: (params: {
    source_code: string;
    test_code: string;
    entry_point?: string;
    use_rl: boolean;
    rl_episodes: number;
  }) => void;
  onNotify?: (title: string, description?: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

const DEMO_PRESETS = [
  {
    id: 'grade',
    label: 'Not Hesaplama (Kısmi Test + RL Artışı)',
    entryPoint: 'get_student_score',
    source: `def get_student_score(score: int) -> str:
    if score > 100 or score < 0:
        return "Invalid score"
    elif score >= 90:
        return "AA"
    elif score >= 80:
        return "BA"
    elif score >= 70:
        return "BB"
    elif score >= 60:
        return "CB"
    elif score >= 50:
        return "CC"
    else:
        return "FF"`,
    test: `def test_only_high_score():
    assert get_student_score(95) == "AA"`,
  },
  {
    id: 'calculator',
    label: 'Hesap Makinesi (Emma Örneği)',
    entryPoint: 'hesapla',
    source: `def hesapla(a: int, b: int, islem: str) -> float:
    if islem == "topla":
        return a + b
    elif islem == "cikar":
        return a - b
    elif islem == "carp":
        return a * b
    elif islem == "bol":
        if b == 0:
            raise ZeroDivisionError("Sıfıra bölünemez")
        return a / b
    return 0`,
    test: `def test_toplama_cikarma():
    assert hesapla(5, 19, "topla") == 24
    assert hesapla(10, 4, "cikar") == 6`,
  },
];

const btnBase = 'active:scale-[0.98] transition-colors duration-150 focus-ring';

export const CoverageModal: React.FC<CoverageModalProps> = ({
  isOpen,
  activeTab,
  onTabChange,
  onClose,
  defaultSourceCode,
  defaultTestCode,
  defaultEntryPoint,
  taskTitle,
  result,
  isLoading,
  error,
  onRunAnalysis,
  onNotify,
}) => {
  const [testFilter, setTestFilter] = useState<'all' | 'user' | 'rl'>('all');
  const [sourceDraft, setSourceDraft] = useState(defaultSourceCode);
  const [testDraft, setTestDraft] = useState(defaultTestCode);
  const [entryDraft, setEntryDraft] = useState(defaultEntryPoint || '');
  const [useRL, setUseRL] = useState(true);
  const [episodes, setEpisodes] = useState(25);
  const [copiedGenerated, setCopiedGenerated] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollAreaRef.current?.scrollTo({ top: 0 });
  }, [activeTab]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const highlightedSourceLines = useMemo(() => {
    if (!result) return [];
    const joined = result.line_details.map((l) => l.code).join('\n');
    return highlightPythonCode(joined);
  }, [result]);

  if (!isOpen) return null;

  const filteredTests = (result?.test_cases || []).filter((t) => {
    if (testFilter === 'all') return true;
    return t.source === testFilter;
  });

  const handleTriggerRun = () => {
    if (!sourceDraft.trim()) return;
    onRunAnalysis({
      source_code: sourceDraft,
      test_code: testDraft,
      entry_point: entryDraft.trim() || undefined,
      use_rl: useRL,
      rl_episodes: episodes,
    });
    if (activeTab === 'editor') {
      onTabChange('coverage');
    }
  };

  const handleApplyPreset = (presetId: string) => {
    if (presetId === 'active') {
      setSourceDraft(defaultSourceCode);
      setTestDraft(defaultTestCode);
      setEntryDraft(defaultEntryPoint || '');
      onRunAnalysis({
        source_code: defaultSourceCode,
        test_code: defaultTestCode,
        entry_point: defaultEntryPoint || undefined,
        use_rl: useRL,
        rl_episodes: episodes,
      });
      return;
    }
    const found = DEMO_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setSourceDraft(found.source);
    setTestDraft(found.test);
    setEntryDraft(found.entryPoint);
    onRunAnalysis({
      source_code: found.source,
      test_code: found.test,
      entry_point: found.entryPoint,
      use_rl: useRL,
      rl_episodes: episodes,
    });
    onTabChange('coverage');
  };

  const handleCopyGeneratedTests = async () => {
    if (!result?.generated_test_code || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(result.generated_test_code);
      setCopiedGenerated(true);
      onNotify?.('Kopyalandı', 'RL tarafından üretilen test kodu panoya kopyalandı', 'success');
      setTimeout(() => setCopiedGenerated(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const handleDownloadJson = () => {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rl_coverage_${result.entry_point}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPy = () => {
    if (!result?.generated_test_code) return;
    const blob = new Blob([result.generated_test_code], { type: 'text/x-python' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `test_rl_${result.entry_point}.py`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // SVG learning curve coordinates
  const history = result?.rl_history || [];
  const chartW = 540;
  const chartH = 210;
  const padL = 42;
  const padR = 16;
  const padT = 16;
  const padB = 30;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const covPoints = history
    .map((h, i) => {
      const x = padL + (history.length > 1 ? (i / (history.length - 1)) * innerW : innerW / 2);
      const y = padT + innerH - (Math.min(100, Math.max(0, h.cumulative_coverage)) / 100) * innerH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const areaPoints =
    history.length > 0
      ? `${padL},${padT + innerH} ${covPoints} ${padL + innerW},${padT + innerH}`
      : '';

  return (
    <div
      style={{ backgroundColor: 'var(--bg-backdrop)' }}
      className="fixed inset-0 z-50 flex items-center justify-center backdrop-blur-xs p-3 sm:p-4"
    >
      <button
        type="button"
        aria-label="Pencereyi kapat"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="coverage-modal-title"
        style={{ boxShadow: 'var(--shadow-modal)' }}
        className="modal-enter relative flex flex-col h-[90vh] max-h-[880px] w-full max-w-6xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-chrome)] overflow-hidden"
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-3.5 bg-[var(--bg-chrome)] shrink-0 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <div
              style={{
                backgroundColor: 'var(--sem-good-bg)',
                borderColor: 'var(--sem-good-border)',
                color: 'var(--sem-good-text)',
              }}
              className="flex h-9 w-9 items-center justify-center rounded-xl border shrink-0"
            >
              <ShieldCheck className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 id="coverage-modal-title" className="text-sm font-semibold text-[var(--text-primary)]">
                  RL Cover Rate &amp; Test Analizi
                </h2>
                <span
                  style={{ color: 'var(--accent-text)' }}
                  className="text-xs font-mono bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2 py-0.5 rounded-md truncate max-w-[260px]"
                >
                  {result?.entry_point || taskTitle}
                </span>
                <span
                  style={{
                    backgroundColor: 'var(--sem-loop-bg)',
                    color: 'var(--sem-loop-text)',
                    borderColor: 'var(--sem-loop-border)',
                  }}
                  className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-medium border"
                >
                  <Cpu className="h-3 w-3" />
                  Tabular Q-Learning · LLM Yok
                </span>
              </div>
              <p className="text-[11.5px] text-[var(--text-secondary)] mt-0.5">
                User Story-3, Story-4 &amp; Story-5 — RL Cover Rate, Test Sayısı, Mutation Score, Test Execution Time ve Compilation Rate
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {/* RL Toggle & Episode Count */}
            <label className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] bg-[var(--bg-subtle)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={useRL}
                onChange={(e) => setUseRL(e.target.checked)}
                className="accent-[var(--accent)] rounded"
              />
              <span>RL Ajanı</span>
            </label>

            <select
              aria-label="RL Bölüm Sayısı"
              value={episodes}
              onChange={(e) => setEpisodes(Number(e.target.value))}
              disabled={!useRL}
              className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2 py-1.5 text-xs text-[var(--text-primary)] font-mono disabled:opacity-50 focus-ring"
            >
              <option value={15}>15 Bölüm</option>
              <option value={25}>25 Bölüm</option>
              <option value={40}>40 Bölüm</option>
            </select>

            <button
              type="button"
              onClick={handleTriggerRun}
              disabled={isLoading || !sourceDraft.trim()}
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--text-on-accent)',
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:opacity-92 text-xs font-semibold disabled:opacity-50 shadow-2xs ${btnBase}`}
            >
              {isLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current" />
              )}
              <span>{isLoading ? 'Çalışıyor...' : 'RL ile Analiz Et'}</span>
            </button>

            {result && (
              <button
                type="button"
                onClick={handleDownloadJson}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] border border-[var(--border-subtle)] ${btnBase}`}
                title="Kapsama raporunu JSON indir"
              >
                <Download className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span className="hidden md:inline">JSON</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Kapat"
              className={`rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] ${btnBase}`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Story-4 KPI Summary Strip */}
        {result && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-5 py-3.5 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] shrink-0">
            {/* KPI 1: Cover Rate */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 flex flex-col justify-between">
              <div className="flex items-center justify-between text-[11.5px] text-[var(--text-secondary)]">
                <span className="font-medium">Cover Rate</span>
                {result.rl_gain > 0 ? (
                  <span
                    style={{
                      backgroundColor: 'var(--sem-good-bg)',
                      color: 'var(--sem-good-text)',
                      borderColor: 'var(--sem-good-border)',
                    }}
                    className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold border tabular-nums"
                  >
                    +%{result.rl_gain} RL
                  </span>
                ) : (
                  <span className="text-[10.5px] font-mono text-[var(--text-muted)] tabular-nums">
                    Baz: %{result.baseline_cover_rate}
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span
                  style={{
                    color:
                      result.cover_rate >= 80
                        ? 'var(--sem-good-text)'
                        : result.cover_rate >= 50
                        ? 'var(--sem-warn-text)'
                        : 'var(--sem-danger-text)',
                  }}
                  className="text-2xl font-bold font-mono tabular-nums"
                >
                  %{result.cover_rate}
                </span>
                <span className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
                  (Test: %{result.baseline_cover_rate})
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                <div
                  style={{
                    width: `${Math.min(100, result.cover_rate)}%`,
                    backgroundColor:
                      result.cover_rate >= 80
                        ? 'var(--sem-good)'
                        : result.cover_rate >= 50
                        ? 'var(--sem-warn)'
                        : 'var(--sem-danger)',
                  }}
                  className="h-full rounded-full transition-all duration-300"
                />
              </div>
            </div>

            {/* KPI 2: Test Count (Story-4) */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 flex flex-col justify-between">
              <div className="flex items-center justify-between text-[11.5px] text-[var(--text-secondary)]">
                <span className="font-medium">Test Sayısı</span>
                <span
                  style={{
                    backgroundColor: 'var(--accent-soft-bg)',
                    color: 'var(--accent-text)',
                    borderColor: 'var(--accent-border)',
                  }}
                  className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold border tabular-nums"
                >
                  {result.passed_tests} geçti
                </span>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-[var(--text-primary)] font-mono tabular-nums">
                  {result.total_tests}
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">toplam test</span>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] mt-1.5 tabular-nums">
                Kullanıcı: <strong className="font-mono">{result.user_test_count}</strong> · RL Üretimi:{' '}
                <strong className="font-mono">{result.rl_test_count}</strong>
              </p>
            </div>

            {/* KPI 3: Covered / Uncovered Count */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 flex flex-col justify-between">
              <div className="flex items-center justify-between text-[11.5px] text-[var(--text-secondary)]">
                <span className="font-medium">Kapsanan / Kapsanmayan</span>
                <span className="text-[10.5px] font-mono text-[var(--text-muted)] tabular-nums">
                  {result.total_executable} satır
                </span>
              </div>
              <div className="mt-1.5 flex items-baseline gap-3 font-mono tabular-nums">
                <span
                  style={{ color: 'var(--sem-good-text)' }}
                  className="text-xl font-bold"
                >
                  {result.covered_count}
                  <span className="text-[11px] font-sans font-normal text-[var(--text-muted)] ml-1">
                    kapsanan
                  </span>
                </span>
                <span
                  style={{
                    color:
                      result.uncovered_count > 0
                        ? 'var(--sem-danger-text)'
                        : 'var(--text-muted)',
                  }}
                  className="text-xl font-bold"
                >
                  {result.uncovered_count}
                  <span className="text-[11px] font-sans font-normal text-[var(--text-muted)] ml-1">
                    eksik
                  </span>
                </span>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] mt-1.5 tabular-nums">
                Kullanıcı: {result.user_covered_lines.length} · RL: {result.rl_covered_lines.length} satır
              </p>
            </div>

            {/* KPI 4: RL Q-Learning Summary */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 flex flex-col justify-between">
              <div className="flex items-center justify-between text-[11.5px] text-[var(--text-secondary)]">
                <span className="font-medium">RL Q-Learning</span>
                <span className="text-[10.5px] font-mono text-[var(--text-muted)] tabular-nums">
                  {result.execution_time_ms} ms
                </span>
              </div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span
                  style={{ color: 'var(--sem-loop-text)' }}
                  className="text-2xl font-bold font-mono tabular-nums"
                >
                  {result.rl_total_reward >= 0 ? `+${result.rl_total_reward}` : result.rl_total_reward}
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">toplam ödül</span>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] mt-1.5 tabular-nums">
                {result.rl_episodes_run} bölüm · 8 Q-Table aksiyonu
              </p>
            </div>

            {/* User Story-5 Strip: Mutation Score, Test Execution Time & Compilation Rate */}
            {result.test_quality && (
              <div className="col-span-2 lg:col-span-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => onTabChange('quality')}
                  className={`rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] px-3 py-2 flex items-center justify-between gap-2 text-left ${btnBase}`}
                  title="Story-5: Detaylı Mutation Score analizi için tıklayın"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Dna className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--sem-loop)' }} />
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                        Mutation Score
                      </div>
                      <div className="text-[10px] font-mono text-[var(--text-muted)] tabular-nums truncate">
                        {result.test_quality.mutation.killed_mutants + result.test_quality.mutation.timeout_mutants}/
                        {result.test_quality.mutation.total_mutants} mutant yakalandı
                      </div>
                    </div>
                  </div>
                  <span
                    style={{
                      color:
                        (result.mutation_score ?? 0) >= 80
                          ? 'var(--sem-good-text)'
                          : (result.mutation_score ?? 0) >= 50
                          ? 'var(--sem-warn-text)'
                          : 'var(--sem-danger-text)',
                    }}
                    className="text-base font-bold font-mono tabular-nums shrink-0"
                  >
                    %{result.mutation_score ?? 0}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onTabChange('quality')}
                  className={`rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] px-3 py-2 flex items-center justify-between gap-2 text-left ${btnBase}`}
                  title="Story-5: Test yürütme süresi profili için tıklayın"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Timer className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                        Test Execution Time
                      </div>
                      <div className="text-[10px] font-mono text-[var(--text-muted)] tabular-nums truncate">
                        Ort: {result.test_quality.execution_time.avg_test_time_ms} ms / test
                      </div>
                    </div>
                  </div>
                  <span
                    style={{ color: 'var(--accent-text)' }}
                    className="text-base font-bold font-mono tabular-nums shrink-0"
                  >
                    {result.test_execution_time_ms ?? 0} ms
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onTabChange('quality')}
                  className={`rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] px-3 py-2 flex items-center justify-between gap-2 text-left ${btnBase}`}
                  title="Story-5: Derleme doğrulama detayları için tıklayın"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileCheck2
                      className="h-3.5 w-3.5 shrink-0"
                      style={{
                        color:
                          (result.compilation_rate ?? 100) >= 80
                            ? 'var(--sem-good)'
                            : 'var(--sem-danger)',
                      }}
                    />
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                        Compilation Rate
                      </div>
                      <div className="text-[10px] font-mono text-[var(--text-muted)] tabular-nums truncate">
                        {result.test_quality.compilation.compiled_count}/
                        {result.test_quality.compilation.total_checked} birim derlendi
                      </div>
                    </div>
                  </div>
                  <span
                    style={{
                      color:
                        (result.compilation_rate ?? 100) >= 80
                          ? 'var(--sem-good-text)'
                          : (result.compilation_rate ?? 100) >= 50
                          ? 'var(--sem-warn-text)'
                          : 'var(--sem-danger-text)',
                    }}
                    className="text-base font-bold font-mono tabular-nums shrink-0"
                  >
                    %{result.compilation_rate ?? 100}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Tab Bar + Demo Presets */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-2.5 bg-[var(--bg-chrome)] shrink-0 flex-wrap">
          <div
            role="tablist"
            aria-label="Kapsama analizi sekmeleri"
            className="flex items-center gap-0.5 rounded-lg bg-[var(--bg-subtle)] p-0.5 border border-[var(--border-subtle)]"
          >
            {(
              [
                { id: 'coverage', label: 'Kod & Kapsama', icon: FileCode2 },
                { id: 'tests', label: 'Test Senaryoları', icon: FlaskConical, count: result?.total_tests },
                { id: 'rl', label: 'RL Öğrenme & Q-Tablo', icon: TrendingUp },
                {
                  id: 'quality',
                  label: 'Mutasyon & Süre',
                  icon: Dna,
                  badge:
                    result?.mutation_score !== undefined
                      ? `%${Math.round(result.mutation_score)}`
                      : undefined,
                },
                { id: 'editor', label: 'Proje & Test Girişi', icon: Edit3 },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onTabChange(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${btnBase} ${
                    isActive
                      ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] shadow-xs border border-[var(--accent-border)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                  {'count' in tab && tab.count !== undefined && (
                    <span className="text-[10.5px] font-mono opacity-75 tabular-nums">
                      {tab.count}
                    </span>
                  )}
                  {'badge' in tab && tab.badge !== undefined && (
                    <span className="text-[10.5px] font-mono opacity-75 tabular-nums">
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 text-[11px]">
            <span className="text-[var(--text-muted)] hidden xl:inline">Hızlı Örnek:</span>
            <button
              type="button"
              onClick={() => handleApplyPreset('active')}
              className={`px-2 py-1 rounded-md bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)] ${btnBase}`}
            >
              Aktif Görev
            </button>
            {DEMO_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleApplyPreset(p.id)}
                className={`px-2 py-1 rounded-md bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)] ${btnBase}`}
              >
                {p.id === 'grade' ? 'Not Hesaplama' : 'Hesap Makinesi'}
              </button>
            ))}
          </div>
        </div>

        {/* Main Scrollable Content */}
        <div ref={scrollAreaRef} className="flex-1 overflow-y-auto p-5 bg-[var(--bg-canvas)]">
          {error && (
            <div
              role="alert"
              style={{
                backgroundColor: 'var(--sem-danger-bg)',
                borderColor: 'var(--sem-danger-border)',
                color: 'var(--sem-danger-text)',
              }}
              className="mb-4 rounded-xl border p-3 flex items-center gap-2 text-xs"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {isLoading && !result ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <Loader2 className="h-7 w-7 animate-spin text-[var(--accent)] mb-3" />
              <p className="text-sm font-medium text-[var(--text-primary)]">
                Q-Learning RL ajanı testleri ve satır kapsamasını hesaplıyor...
              </p>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                Proje kodu ve test kodu izole Python sürecinde çalıştırılıyor.
              </p>
            </div>
          ) : (
            <>
              {/* TAB 1: Emma / ReSharper Line-by-Line Coverage + Function Summary */}
              {activeTab === 'coverage' && result && (
                <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-4 items-start">
                  {/* Left: Line-by-line highlighted source code */}
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
                    <div className="px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[var(--text-primary)]">
                        Satır Bazlı Kapsama Haritası
                      </span>
                      <div className="flex items-center gap-3 text-[11px] text-[var(--text-secondary)]">
                        <span className="inline-flex items-center gap-1">
                          <span
                            className="h-2.5 w-2.5 rounded-xs"
                            style={{ backgroundColor: 'var(--sem-good)' }}
                          />
                          Kapsanan
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span
                            className="h-2.5 w-2.5 rounded-xs"
                            style={{ backgroundColor: 'var(--sem-danger)' }}
                          />
                          Kapsanmayan
                        </span>
                      </div>
                    </div>

                    <div className="overflow-x-auto bg-[var(--bg-code)] py-2 font-mono text-[12px]">
                      {result.line_details.map((item, idx) => {
                        const rowBg = !item.executable
                          ? undefined
                          : item.covered
                          ? 'var(--sem-good-bg)'
                          : 'var(--sem-danger-bg)';
                        const borderLeft = !item.executable
                          ? 'transparent'
                          : item.covered
                          ? 'var(--sem-good)'
                          : 'var(--sem-danger)';

                        const sourceBadge =
                          item.covered_by === 'both'
                            ? 'Test+RL'
                            : item.covered_by === 'user'
                            ? 'Test'
                            : item.covered_by === 'rl'
                            ? 'RL'
                            : null;

                        return (
                          <div
                            key={item.line}
                            style={{
                              backgroundColor: rowBg,
                              borderLeftColor: borderLeft,
                            }}
                            className="flex items-center gap-2.5 px-3 py-[3px] border-l-3"
                          >
                            <span className="w-6 text-right text-[11px] text-[var(--text-muted)] tabular-nums select-none shrink-0">
                              {item.line}
                            </span>
                            <span className="flex-1 whitespace-pre text-[var(--text-primary)] leading-[1.55]">
                              {highlightedSourceLines[idx] ?? (item.code || ' ')}
                            </span>
                            {item.executable && (
                              <span className="shrink-0 flex items-center gap-1.5 text-[10px] font-mono tabular-nums">
                                {item.covered ? (
                                  <>
                                    {sourceBadge && (
                                      <span
                                        style={{
                                          backgroundColor:
                                            item.covered_by === 'rl'
                                              ? 'var(--sem-loop-bg)'
                                              : 'var(--sem-good-bg)',
                                          color:
                                            item.covered_by === 'rl'
                                              ? 'var(--sem-loop-text)'
                                              : 'var(--sem-good-text)',
                                        }}
                                        className="px-1.5 py-0.5 rounded font-medium"
                                      >
                                        {sourceBadge}
                                      </span>
                                    )}
                                    <span className="text-[var(--text-muted)]">×{item.hits}</span>
                                  </>
                                ) : (
                                  <span
                                    style={{ color: 'var(--sem-danger-text)' }}
                                    className="font-medium"
                                  >
                                    Kapsanmadı
                                  </span>
                                )}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right: Emma / ReSharper Function Coverage Table + Uncovered Lines */}
                  <div className="space-y-4">
                    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
                      <div className="px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex items-center justify-between">
                        <span className="text-xs font-semibold text-[var(--text-primary)]">
                          Fonksiyon Kapsama Özeti
                        </span>
                        <span className="text-[10.5px] font-mono text-[var(--text-muted)]">
                          Emma / ReSharper Görünümü
                        </span>
                      </div>
                      <div className="p-3.5 space-y-2.5">
                        {result.function_summaries.map((fn) => (
                          <div
                            key={`${fn.name}_${fn.line_start}`}
                            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3"
                          >
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-mono font-semibold text-[var(--text-primary)] truncate">
                                {fn.name}()
                              </span>
                              <span
                                style={{
                                  color:
                                    fn.cover_rate >= 80
                                      ? 'var(--sem-good-text)'
                                      : fn.cover_rate >= 50
                                      ? 'var(--sem-warn-text)'
                                      : 'var(--sem-danger-text)',
                                }}
                                className="font-mono font-bold tabular-nums"
                              >
                                %{fn.cover_rate}
                              </span>
                            </div>

                            <div className="mt-2 h-2 w-full rounded-full bg-[var(--bg-surface)] overflow-hidden flex">
                              <div
                                style={{
                                  width: `${fn.cover_rate}%`,
                                  backgroundColor: 'var(--sem-good)',
                                }}
                                className="h-full"
                              />
                              <div
                                style={{
                                  width: `${Math.max(0, 100 - fn.cover_rate)}%`,
                                  backgroundColor: 'var(--sem-danger)',
                                  opacity: 0.45,
                                }}
                                className="h-full"
                              />
                            </div>

                            <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--text-secondary)] font-mono tabular-nums">
                              <span>
                                Kapsanan: <strong>{fn.covered_statements}</strong> / {fn.total_statements}
                              </span>
                              <span>
                                Eksik: <strong>{fn.missed_statements}</strong> · L{fn.line_start}–{fn.line_end}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Uncovered Lines Card */}
                    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
                      <div className="px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex items-center justify-between">
                        <span className="text-xs font-semibold text-[var(--text-primary)]">
                          Kapsanmayan Satırlar ({result.uncovered_count})
                        </span>
                        <span className="text-[10.5px] font-mono text-[var(--text-muted)]">
                          Uncovered Lines
                        </span>
                      </div>
                      <div className="p-3.5">
                        {result.uncovered_lines.length === 0 ? (
                          <div
                            style={{
                              backgroundColor: 'var(--sem-good-bg)',
                              borderColor: 'var(--sem-good-border)',
                              color: 'var(--sem-good-text)',
                            }}
                            className="rounded-xl border p-3 flex items-center gap-2 text-xs font-medium"
                          >
                            <CheckCircle2 className="h-4 w-4 shrink-0" />
                            <span>Tüm yürütülebilir satırlar kapsandı (%100 Cover Rate).</span>
                          </div>
                        ) : (
                          <div className="space-y-1.5 max-h-52 overflow-y-auto">
                            {result.line_details
                              .filter((l) => l.executable && !l.covered)
                              .map((l) => (
                                <div
                                  key={l.line}
                                  style={{
                                    backgroundColor: 'var(--sem-danger-bg)',
                                    borderColor: 'var(--sem-danger-border)',
                                  }}
                                  className="rounded-lg border px-2.5 py-1.5 flex items-center gap-2.5 font-mono text-[11.5px]"
                                >
                                  <span
                                    style={{ color: 'var(--sem-danger-text)' }}
                                    className="font-semibold tabular-nums shrink-0"
                                  >
                                    L{l.line}
                                  </span>
                                  <span className="text-[var(--text-primary)] truncate">
                                    {l.code.trim()}
                                  </span>
                                </div>
                              ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: Test Cases (Story-4) */}
              {activeTab === 'tests' && result && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1">
                      {(
                        [
                          { id: 'all', label: `Tümü (${result.total_tests})` },
                          { id: 'user', label: `Kullanıcı Testi (${result.user_test_count})` },
                          { id: 'rl', label: `RL Üretimi (${result.rl_test_count})` },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setTestFilter(f.id)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${btnBase} ${
                            testFilter === f.id
                              ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] border-[var(--accent-border)]'
                              : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleCopyGeneratedTests}
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] ${btnBase}`}
                      >
                        {copiedGenerated ? (
                          <Check className="h-3.5 w-3.5 text-[var(--sem-good)]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5 text-[var(--accent)]" />
                        )}
                        <span>RL Testlerini Kopyala</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadPy}
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] ${btnBase}`}
                      >
                        <Download className="h-3.5 w-3.5 text-[var(--accent)]" />
                        <span>.py İndir</span>
                      </button>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] text-[var(--text-secondary)] text-left">
                          <th className="px-3.5 py-2.5 font-medium">Durum</th>
                          <th className="px-3.5 py-2.5 font-medium">Kaynak / Strateji</th>
                          <th className="px-3.5 py-2.5 font-medium">Test Çağrısı / Girdi</th>
                          <th className="px-3.5 py-2.5 font-medium">Çıktı</th>
                          <th className="px-3.5 py-2.5 font-medium text-right">Satır</th>
                          <th className="px-3.5 py-2.5 font-medium text-right">Süre (ms)</th>
                          <th className="px-3.5 py-2.5 font-medium text-right">Ödül</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {filteredTests.map((tc) => (
                          <tr key={tc.id} className="hover:bg-[var(--bg-subtle)]/60">
                            <td className="px-3.5 py-2.5 whitespace-nowrap">
                              {tc.status === 'passed' ? (
                                <span
                                  style={{ color: 'var(--sem-good-text)' }}
                                  className="inline-flex items-center gap-1 font-medium"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Geçti
                                </span>
                              ) : (
                                <span
                                  style={{ color: 'var(--sem-danger-text)' }}
                                  className="inline-flex items-center gap-1 font-medium"
                                  title={tc.error_message || ''}
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  {tc.status === 'failed' ? 'Başarısız' : 'Hata'}
                                </span>
                              )}
                            </td>
                            <td className="px-3.5 py-2.5 whitespace-nowrap">
                              <span
                                style={
                                  tc.source === 'rl'
                                    ? {
                                        backgroundColor: 'var(--sem-loop-bg)',
                                        color: 'var(--sem-loop-text)',
                                        borderColor: 'var(--sem-loop-border)',
                                      }
                                    : {
                                        backgroundColor: 'var(--accent-soft-bg)',
                                        color: 'var(--accent-text)',
                                        borderColor: 'var(--accent-border)',
                                      }
                                }
                                className="inline-flex items-center px-2 py-0.5 rounded-md text-[10.5px] font-medium border"
                              >
                                {tc.source === 'rl' ? `RL · ${tc.strategy}` : 'Kullanıcı'}
                              </span>
                            </td>
                            <td className="px-3.5 py-2.5 font-mono text-[11px] text-[var(--text-primary)] max-w-[300px] truncate" title={tc.inputs_repr}>
                              {tc.inputs_repr}
                            </td>
                            <td className="px-3.5 py-2.5 font-mono text-[11px] text-[var(--text-secondary)] max-w-[140px] truncate" title={tc.output_repr}>
                              {tc.output_repr}
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[var(--text-primary)]">
                              {tc.covered_lines.length}
                              {tc.new_lines_covered > 0 && tc.source === 'rl' && (
                                <span
                                  style={{ color: 'var(--sem-good-text)' }}
                                  className="ml-1 text-[10px]"
                                >
                                  (+{tc.new_lines_covered})
                                </span>
                              )}
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[var(--text-secondary)] whitespace-nowrap">
                              {tc.duration_ms.toFixed(3)}
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                              {tc.source === 'rl' ? (
                                <span
                                  style={{
                                    color:
                                      tc.reward >= 0
                                        ? 'var(--sem-good-text)'
                                        : 'var(--sem-danger-text)',
                                  }}
                                  className="font-semibold"
                                >
                                  {tc.reward >= 0 ? `+${tc.reward}` : tc.reward}
                                </span>
                              ) : (
                                <span className="text-[var(--text-muted)]">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Generated Python Test Preview */}
                  {result.generated_test_code && (
                    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
                      <div className="px-4 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] text-xs font-semibold text-[var(--text-primary)]">
                        RL Ajanı Tarafından Üretilen Çalıştırılabilir Python Test Kodu
                      </div>
                      <pre className="p-3.5 bg-[var(--bg-code)] font-mono text-[11.5px] text-[var(--text-primary)] overflow-x-auto leading-relaxed select-text">
                        {result.generated_test_code}
                      </pre>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: RL Learning Curve & Q-Table */}
              {activeTab === 'rl' && result && (
                <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-4 items-start">
                  {/* Left: Episode vs Cumulative Coverage SVG Chart */}
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <h4 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                        <TrendingUp className="h-4 w-4 text-[var(--accent)]" />
                        Q-Learning Kapsama İlerleme Eğrisi
                      </h4>
                      <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                        {result.rl_episodes_run} bölüm · ε-greedy
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mb-3">
                      Her RL bölümünde seçilen aksiyonun toplam Cover Rate (%) üzerindeki kümülatif artışı.
                    </p>

                    {history.length === 0 ? (
                      <div className="py-12 text-center text-xs text-[var(--text-muted)]">
                        RL ajanı devre dışı bırakıldı. Öğrenme eğrisini görmek için RL Ajanını etkinleştirin.
                      </div>
                    ) : (
                      <svg
                        viewBox={`0 0 ${chartW} ${chartH}`}
                        role="img"
                        aria-label="RL bölüm bazlı kapsama eğrisi"
                        className="w-full h-auto"
                      >
                        {[0, 25, 50, 75, 100].map((pct) => {
                          const y = padT + innerH - (pct / 100) * innerH;
                          return (
                            <g key={pct}>
                              <line
                                x1={padL}
                                y1={y}
                                x2={chartW - padR}
                                y2={y}
                                stroke="var(--chart-grid)"
                                strokeDasharray={pct === 0 ? undefined : '3 3'}
                                strokeWidth="1"
                              />
                              <text
                                x={padL - 6}
                                y={y + 3}
                                textAnchor="end"
                                fill="var(--chart-tick)"
                                fontSize="9.5"
                                fontFamily="JetBrains Mono, monospace"
                              >
                                %{pct}
                              </text>
                            </g>
                          );
                        })}

                        <polygon
                          points={areaPoints}
                          fill="var(--accent)"
                          fillOpacity="0.14"
                        />
                        <polyline
                          points={covPoints}
                          fill="none"
                          stroke="var(--accent)"
                          strokeWidth="2.2"
                          strokeLinejoin="round"
                        />

                        {history.map((h, i) => {
                          const x =
                            padL +
                            (history.length > 1 ? (i / (history.length - 1)) * innerW : innerW / 2);
                          const y =
                            padT +
                            innerH -
                            (Math.min(100, Math.max(0, h.cumulative_coverage)) / 100) * innerH;
                          return (
                            <circle
                              key={h.episode}
                              cx={x}
                              cy={y}
                              r={h.new_lines > 0 ? 4 : 2.2}
                              fill={h.new_lines > 0 ? 'var(--sem-good)' : 'var(--accent)'}
                              stroke="var(--bg-surface)"
                              strokeWidth="1.2"
                            >
                              <title>
                                {`Bölüm ${h.episode} (${h.action_label}): %${h.cumulative_coverage} | Ödül: ${h.reward}`}
                              </title>
                            </circle>
                          );
                        })}

                        <text
                          x={padL}
                          y={chartH - 6}
                          fill="var(--chart-tick)"
                          fontSize="9.5"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          Ep 1
                        </text>
                        <text
                          x={chartW - padR}
                          y={chartH - 6}
                          textAnchor="end"
                          fill="var(--chart-tick)"
                          fontSize="9.5"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          Ep {history.length}
                        </text>
                      </svg>
                    )}

                    <div className="mt-2 pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                      <span>Formül: Q(s,a) ← Q(s,a) + α [r + γ max Q(s′,a′) − Q(s,a)]</span>
                      <span className="font-mono text-[var(--text-muted)]">α=0.25 · γ=0.85</span>
                    </div>
                  </div>

                  {/* Right: Q-Table Strategy Breakdown */}
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
                    <div className="px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex items-center justify-between">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        Q-Table Aksiyon Stratejileri
                      </span>
                      <span className="text-[10.5px] font-mono text-[var(--text-muted)]">
                        8 Aksiyon
                      </span>
                    </div>
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)] text-left">
                          <th className="px-3.5 py-2 font-medium">Strateji</th>
                          <th className="px-2.5 py-2 font-medium text-right">Seçim</th>
                          <th className="px-2.5 py-2 font-medium text-right">Ort. Q</th>
                          <th className="px-3.5 py-2 font-medium text-right">Yeni Satır</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)] font-mono tabular-nums">
                        {result.rl_strategies.map((st) => (
                          <tr key={st.action} className="hover:bg-[var(--bg-subtle)]/60">
                            <td className="px-3.5 py-2 font-sans text-[var(--text-primary)]">
                              {st.label}
                            </td>
                            <td className="px-2.5 py-2 text-right text-[var(--text-secondary)]">
                              {st.selections}
                            </td>
                            <td
                              style={{
                                color:
                                  st.q_value > 0
                                    ? 'var(--sem-good-text)'
                                    : st.q_value < 0
                                    ? 'var(--sem-danger-text)'
                                    : 'var(--text-muted)',
                              }}
                              className="px-2.5 py-2 text-right font-semibold"
                            >
                              {st.q_value > 0 ? `+${st.q_value}` : st.q_value}
                            </td>
                            <td className="px-3.5 py-2 text-right text-[var(--text-primary)]">
                              {st.lines_discovered}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 4: User Story-5 Mutation Score, Execution Time & Compilation Rate */}
              {activeTab === 'quality' && result?.test_quality && (
                <Story5QualityTab quality={result.test_quality} />
              )}

              {/* TAB 5: User Source Code & Test Code Input (Story-3 requirement) */}
              {activeTab === 'editor' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden flex flex-col">
                      <div className="px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex items-center justify-between">
                        <label
                          htmlFor="cov-source-editor"
                          className="text-xs font-semibold text-[var(--text-primary)]"
                        >
                          Proje / Uygulama Kodu (Python)
                        </label>
                        <input
                          type="text"
                          value={entryDraft}
                          onChange={(e) => setEntryDraft(e.target.value)}
                          placeholder="Hedef fonksiyon (otomatik)"
                          className="rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2 py-0.5 text-[11px] font-mono text-[var(--text-primary)] w-44 focus-ring"
                        />
                      </div>
                      <textarea
                        id="cov-source-editor"
                        value={sourceDraft}
                        onChange={(e) => setSourceDraft(e.target.value)}
                        spellCheck={false}
                        rows={15}
                        className="w-full flex-1 bg-[var(--bg-code)] p-3.5 font-mono text-xs text-[var(--text-primary)] leading-relaxed resize-none focus-ring"
                        placeholder="def fonksiyon(x): ..."
                      />
                    </div>

                    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden flex flex-col">
                      <div className="px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex items-center justify-between">
                        <label
                          htmlFor="cov-test-editor"
                          className="text-xs font-semibold text-[var(--text-primary)]"
                        >
                          Projeye Ait Test Kodu (assert / def test_*)
                        </label>
                        <span className="text-[11px] text-[var(--text-muted)]">
                          Boş bırakılırsa yalnızca RL üretir
                        </span>
                      </div>
                      <textarea
                        id="cov-test-editor"
                        value={testDraft}
                        onChange={(e) => setTestDraft(e.target.value)}
                        spellCheck={false}
                        rows={15}
                        className="w-full flex-1 bg-[var(--bg-code)] p-3.5 font-mono text-xs text-[var(--text-primary)] leading-relaxed resize-none focus-ring"
                        placeholder="def test_ornek():&#10;    assert fonksiyon(1) == True"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={handleTriggerRun}
                      disabled={isLoading || !sourceDraft.trim()}
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--text-on-accent)',
                      }}
                      className={`flex items-center gap-2 px-4 py-2 rounded-xl hover:opacity-92 text-xs font-semibold disabled:opacity-50 shadow-xs ${btnBase}`}
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>Proje + Test Kodunu RL ile Analiz Et</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
