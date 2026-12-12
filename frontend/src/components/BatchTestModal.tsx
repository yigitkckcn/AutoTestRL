import React, { useEffect, useState, useRef } from 'react';
import {
  X,
  Database,
  Play,
  Download,
  FileSpreadsheet,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  BarChart3,
  ListChecks,
  Lock,
  Sparkles,
} from 'lucide-react';
import type {
  DatasetInfo,
  DataLeakageCheck,
  BatchTestReportResponse,
} from '../types';
import {
  fetchBatchDatasets,
  runBatchTests,
  exportBatchReportCsv,
} from '../services/api';

interface BatchTestModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNotify?: (
    title: string,
    description?: string,
    type?: 'info' | 'success' | 'warning' | 'error'
  ) => void;
}

type BatchModalTab = 'datasets' | 'tasks' | 'protocol';

const btnBase = 'active:scale-[0.98] transition-colors duration-150 focus-ring';

function stageBadgeStyle(stage: number): React.CSSProperties {
  if (stage === 1) {
    return {
      backgroundColor: 'var(--sem-loop-bg)',
      color: 'var(--sem-loop-text)',
      borderColor: 'var(--sem-loop-border)',
    };
  }
  if (stage === 2) {
    return {
      backgroundColor: 'var(--accent-soft-bg)',
      color: 'var(--accent-text)',
      borderColor: 'var(--accent-border)',
    };
  }
  return {
    backgroundColor: 'var(--sem-good-bg)',
    color: 'var(--sem-good-text)',
    borderColor: 'var(--sem-good-border)',
  };
}

function metricTextColor(val: number): string {
  if (val >= 80) return 'var(--sem-good-text)';
  if (val >= 50) return 'var(--sem-warn-text)';
  return 'var(--sem-danger-text)';
}

export const BatchTestModal: React.FC<BatchTestModalProps> = ({
  isOpen,
  onClose,
  onNotify,
}) => {
  const [datasets, setDatasets] = useState<DatasetInfo[]>([]);
  const [leakageCheck, setLeakageCheck] = useState<DataLeakageCheck | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([
    'TestGenEvalLite',
    'TestGenEval',
    'HumanEval',
    '67_Python_Code_Small_DataSet',
  ]);
  const [sampleSize, setSampleSize] = useState<number>(5);
  const [rlEpisodes, setRlEpisodes] = useState<number>(15);
  const [useRL, setUseRL] = useState<boolean>(true);
  const [includeMutation, setIncludeMutation] = useState<boolean>(true);
  const [autoTuneOnLite, setAutoTuneOnLite] = useState<boolean>(true);

  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<BatchTestReportResponse | null>(null);
  const [activeTab, setActiveTab] = useState<BatchModalTab>('datasets');
  const [taskDatasetFilter, setTaskDatasetFilter] = useState<string>('all');
  const scrollRef = useRef<HTMLDivElement>(null);
  const isLoadingMeta = isOpen && datasets.length === 0 && !error;

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || datasets.length > 0) return;
    let active = true;
    fetchBatchDatasets()
      .then((res) => {
        if (!active) return;
        setDatasets(res.datasets);
        setLeakageCheck(res.leakage_check);
        setSelectedIds(res.datasets.map((d) => d.id));
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : 'Veri seti listesi alınamadı.'
        );
      });
    return () => {
      active = false;
    };
  }, [isOpen, datasets.length]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [activeTab]);

  if (!isOpen) return null;

  const toggleDataset = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectAllProtocol = () => {
    setSelectedIds(datasets.map((d) => d.id));
    setAutoTuneOnLite(true);
    setUseRL(true);
    setIncludeMutation(true);
  };

  const handleRunBatch = async () => {
    if (selectedIds.length === 0 || isRunning) return;
    setIsRunning(true);
    setError(null);
    try {
      const data = await runBatchTests({
        dataset_ids: selectedIds,
        sample_size: sampleSize === 0 ? null : sampleSize,
        use_rl: useRL,
        rl_episodes: rlEpisodes,
        include_mutation: includeMutation,
        max_mutants: 12,
        auto_tune_on_lite: autoTuneOnLite,
        enforce_protocol_order: true,
        seed: 42,
      });
      setReport(data);
      setLeakageCheck(data.leakage_check);
      setTaskDatasetFilter('all');
      setActiveTab('datasets');
      onNotify?.(
        'Toplu Test Tamamlandı',
        `${data.overall_summary.datasets_evaluated} veri seti · ${data.overall_summary.total_tasks_evaluated} görev analiz edildi`,
        'success'
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Toplu test yürütme sırasında hata oluştu.';
      setError(msg);
      onNotify?.('Toplu Test Hatası', msg, 'error');
    } finally {
      setIsRunning(false);
    }
  };

  const handleDownloadJson = () => {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `autotest_rl_batch_report_${report.run_id}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.('JSON Rapor İndirildi', 'Veri seti bazlı toplu rapor kaydedildi', 'success');
  };

  const handleDownloadCsv = async () => {
    if (!report) return;
    try {
      const csvText = await exportBatchReportCsv(report);
      const blob = new Blob(['\uFEFF' + csvText], {
        type: 'text/csv;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `autotest_rl_batch_report_${report.run_id}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      onNotify?.('CSV Rapor İndirildi', 'Excel uyumlu veri seti raporu kaydedildi', 'success');
    } catch {
      onNotify?.('Dışa Aktarım Hatası', 'CSV raporu oluşturulamadı', 'error');
    }
  };

  const allTaskRows = (report?.dataset_reports || []).flatMap((ds) =>
    ds.task_results.map((t) => ({
      ...t,
      dataset_name: ds.dataset_name,
      stage: ds.stage,
    }))
  );

  const filteredTasks = allTaskRows.filter((t) =>
    taskDatasetFilter === 'all' ? true : t.dataset_id === taskDatasetFilter
  );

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
        aria-labelledby="batch-modal-title"
        style={{ boxShadow: 'var(--shadow-modal)' }}
        className="modal-enter relative flex flex-col h-[92vh] max-h-[900px] w-full max-w-6xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-chrome)] overflow-hidden"
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-3.5 bg-[var(--bg-chrome)] shrink-0 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <div
              style={{
                backgroundColor: 'var(--sem-warn-bg)',
                borderColor: 'var(--sem-warn-border)',
                color: 'var(--sem-warn-text)',
              }}
              className="flex h-9 w-9 items-center justify-center rounded-xl border shrink-0"
            >
              <Database className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2
                  id="batch-modal-title"
                  className="text-sm font-semibold text-[var(--text-primary)]"
                >
                  Toplu Test Modülü &amp; Veri Seti Raporu
                </h2>
                {leakageCheck && (
                  <span
                    style={
                      leakageCheck.leakage_free
                        ? {
                            backgroundColor: 'var(--sem-good-bg)',
                            color: 'var(--sem-good-text)',
                            borderColor: 'var(--sem-good-border)',
                          }
                        : {
                            backgroundColor: 'var(--sem-danger-bg)',
                            color: 'var(--sem-danger-text)',
                            borderColor: 'var(--sem-danger-border)',
                          }
                    }
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-medium border"
                  >
                    <ShieldCheck className="h-3 w-3" />
                    {leakageCheck.leakage_free
                      ? `Dateleake Yok · ${leakageCheck.total_unique_tasks} Benzersiz Görev`
                      : 'Çakışma Tespit Edildi'}
                  </span>
                )}
              </div>
              <p className="text-[11.5px] text-[var(--text-secondary)] mt-0.5">
                User Story-6 — TestGenEvalLite, TestGenEval, HumanEval ve 67_Python_Code_Small_DataSet toplu değerlendirme ve veri seti bazlı raporlama
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <select
              aria-label="Veri seti başına örnek sayısı"
              value={sampleSize}
              onChange={(e) => setSampleSize(Number(e.target.value))}
              disabled={isRunning}
              className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2 py-1.5 text-xs text-[var(--text-primary)] font-mono focus-ring"
              title="Her veri setinden çalıştırılacak görev sayısı"
            >
              <option value={3}>3 Görev / Set</option>
              <option value={5}>5 Görev / Set</option>
              <option value={10}>10 Görev / Set</option>
              <option value={20}>20 Görev / Set</option>
              <option value={0}>Tümü</option>
            </select>

            <select
              aria-label="RL Bölüm Sayısı"
              value={rlEpisodes}
              onChange={(e) => setRlEpisodes(Number(e.target.value))}
              disabled={isRunning || !useRL}
              className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2 py-1.5 text-xs text-[var(--text-primary)] font-mono disabled:opacity-50 focus-ring"
            >
              <option value={10}>10 Bölüm</option>
              <option value={15}>15 Bölüm</option>
              <option value={25}>25 Bölüm</option>
            </select>

            <button
              type="button"
              onClick={handleRunBatch}
              disabled={isRunning || selectedIds.length === 0}
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--text-on-accent)',
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:opacity-92 text-xs font-semibold disabled:opacity-50 shadow-2xs ${btnBase}`}
            >
              {isRunning ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-current" />
              )}
              <span>{isRunning ? 'Toplu Test Çalışıyor...' : 'Toplu Testi Çalıştır'}</span>
            </button>

            {report && (
              <>
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] border border-[var(--border-subtle)] ${btnBase}`}
                  title="Veri seti bazlı CSV raporu indir"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" style={{ color: 'var(--sem-good)' }} />
                  <span className="hidden md:inline">CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] border border-[var(--border-subtle)] ${btnBase}`}
                  title="Veri seti bazlı JSON raporu indir"
                >
                  <Download className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span className="hidden md:inline">JSON</span>
                </button>
              </>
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

        {/* Dataset Selector + Anti-Leakage Controls */}
        <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-5 py-3 shrink-0 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-[var(--text-primary)]">
                Veri Setleri ({selectedIds.length}/4 seçili)
              </span>
              <button
                type="button"
                onClick={selectAllProtocol}
                className={`px-2 py-0.5 rounded-md text-[11px] font-medium bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--accent-text)] border border-[var(--accent-border)] ${btnBase}`}
              >
                4 Veri Seti Tam Protokol
              </button>
            </div>

            <div className="flex items-center gap-3 flex-wrap text-[11.5px] text-[var(--text-secondary)]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoTuneOnLite}
                  onChange={(e) => setAutoTuneOnLite(e.target.checked)}
                  disabled={!useRL}
                  className="accent-[var(--accent)] rounded"
                />
                <span>Aşama-1 RL Ödül Ayarı (TestGenEvalLite)</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useRL}
                  onChange={(e) => setUseRL(e.target.checked)}
                  className="accent-[var(--accent)] rounded"
                />
                <span>RL Ajanı</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeMutation}
                  onChange={(e) => setIncludeMutation(e.target.checked)}
                  className="accent-[var(--accent)] rounded"
                />
                <span>Mutasyon Skoru</span>
              </label>
            </div>
          </div>

          {isLoadingMeta ? (
            <div className="text-xs text-[var(--text-muted)] py-2 flex items-center gap-2">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Veri setleri yükleniyor...
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {datasets.map((ds) => {
                const isSelected = selectedIds.includes(ds.id);
                return (
                  <button
                    key={ds.id}
                    type="button"
                    onClick={() => toggleDataset(ds.id)}
                    className={`rounded-xl border p-2.5 text-left transition-colors ${btnBase} ${
                      isSelected
                        ? 'bg-[var(--bg-surface)] border-[var(--accent-border)] shadow-2xs'
                        : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)] opacity-65 hover:opacity-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span
                        style={stageBadgeStyle(ds.stage)}
                        className="px-1.5 py-0.2 rounded text-[10px] font-mono font-semibold border"
                      >
                        {ds.stage_label}
                      </span>
                      <span className="text-[10.5px] font-mono text-[var(--text-muted)] tabular-nums">
                        {ds.total_tasks} görev
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-1.5">
                      <span className="text-xs font-semibold font-mono text-[var(--text-primary)] truncate">
                        {ds.name}
                      </span>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        readOnly
                        tabIndex={-1}
                        className="accent-[var(--accent)] rounded pointer-events-none"
                      />
                    </div>
                    <p className="mt-0.5 text-[10.5px] text-[var(--text-secondary)] truncate">
                      {ds.role_label}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Tab Bar (shown when report exists) */}
        {report && (
          <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-2 bg-[var(--bg-chrome)] shrink-0 flex-wrap">
            <div
              role="tablist"
              aria-label="Toplu test rapor sekmeleri"
              className="flex items-center gap-0.5 rounded-lg bg-[var(--bg-subtle)] p-0.5 border border-[var(--border-subtle)]"
            >
              {(
                [
                  {
                    id: 'datasets',
                    label: 'Veri Seti Raporu',
                    icon: BarChart3,
                    count: report.dataset_reports.length,
                  },
                  {
                    id: 'tasks',
                    label: 'Görev Detayları',
                    icon: ListChecks,
                    count: report.overall_summary.total_tasks_evaluated,
                  },
                  {
                    id: 'protocol',
                    label: 'Dateleake & RL Ayar',
                    icon: Lock,
                  },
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
                    onClick={() => setActiveTab(tab.id)}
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
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
              <span>Run: {report.run_id}</span>
              <span>·</span>
              <span>Toplam Süre: {(report.total_elapsed_ms / 1000).toFixed(2)} sn</span>
            </div>
          </div>
        )}

        {/* Main Scrollable Content */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 bg-[var(--bg-canvas)]">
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

          {isRunning ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-[var(--accent)] mb-3" />
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                3 Aşamalı Toplu Test &amp; Veri Seti Raporu Çalıştırılıyor...
              </p>
              <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-lg">
                Aşama 1 (TestGenEvalLite RL Ayarı) → Aşama 2 (TestGenEval Ana Deney) → Aşama 3 (HumanEval &amp; 67_Python_Code_Small Dış Test) sırasıyla işleniyor.
              </p>
            </div>
          ) : !report ? (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center max-w-2xl mx-auto my-6">
              <div
                style={{
                  backgroundColor: 'var(--accent-soft-bg)',
                  borderColor: 'var(--accent-border)',
                  color: 'var(--accent-text)',
                }}
                className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border mb-3"
              >
                <Sparkles className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Dateleake Korumalı Toplu Test Modülü Hazır
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-1.5 leading-relaxed">
                Yukarıdan test etmek istediğiniz veri setlerini ve görev sayısını seçip{' '}
                <strong>Toplu Testi Çalıştır</strong> butonuna tıklayın. Sistem her veri seti için{' '}
                <strong>Cover Rate, RL Artışı, Mutation Score, Test Execution Time</strong> ve{' '}
                <strong>Compilation Rate</strong> değerlerini ayrı ayrı raporlayacaktır.
              </p>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-left text-[11px]">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
                  <div className="font-semibold text-[var(--text-primary)]">1. Geliştirme (Dev)</div>
                  <div className="font-mono text-[var(--sem-loop-text)] mt-0.5">TestGenEvalLite</div>
                  <p className="text-[var(--text-secondary)] mt-1">
                    RL ödül fonksiyonu profilleri yalnızca bu sette ayarlanır ve dondurulur.
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
                  <div className="font-semibold text-[var(--text-primary)]">2. Ana Deney</div>
                  <div className="font-mono text-[var(--accent-text)] mt-0.5">TestGenEval</div>
                  <p className="text-[var(--text-secondary)] mt-1">
                    Dondurulmuş RL ajanı ile Coverage, Mutation Score ve süre ölçümü yapılır.
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
                  <div className="font-semibold text-[var(--text-primary)]">3. Bağımsız Dış Test</div>
                  <div className="font-mono text-[var(--sem-good-text)] mt-0.5">
                    HumanEval + 67_Small
                  </div>
                  <p className="text-[var(--text-secondary)] mt-1">
                    Görülmemiş problem kümelerinde genellenebilirlik doğrulanır.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Overall KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                    <span className="font-medium">Ort. Cover Rate</span>
                    <span
                      style={{
                        backgroundColor: 'var(--sem-good-bg)',
                        color: 'var(--sem-good-text)',
                        borderColor: 'var(--sem-good-border)',
                      }}
                      className="px-1.5 py-0.2 rounded text-[10px] font-mono font-semibold border tabular-nums"
                    >
                      +%{report.overall_summary.avg_rl_gain} RL
                    </span>
                  </div>
                  <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
                    <span
                      style={{ color: metricTextColor(report.overall_summary.avg_cover_rate) }}
                      className="text-2xl font-bold"
                    >
                      %{report.overall_summary.avg_cover_rate}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      (Baz: %{report.overall_summary.avg_baseline_cover_rate})
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                    <span className="font-medium">Ort. Mutation Score</span>
                    <span className="text-[10.5px] font-mono text-[var(--text-muted)] tabular-nums">
                      {report.overall_summary.datasets_evaluated} veri seti
                    </span>
                  </div>
                  <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
                    <span
                      style={{ color: metricTextColor(report.overall_summary.avg_mutation_score) }}
                      className="text-2xl font-bold"
                    >
                      %{report.overall_summary.avg_mutation_score}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">mutasyon</span>
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                    <span className="font-medium">Ort. Execution Time</span>
                    <span className="text-[10.5px] font-mono text-[var(--text-muted)] tabular-nums">
                      Top: {report.overall_summary.total_test_execution_time_ms} ms
                    </span>
                  </div>
                  <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
                    <span style={{ color: 'var(--accent-text)' }} className="text-2xl font-bold">
                      {report.overall_summary.avg_test_execution_time_ms} ms
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">/ görev</span>
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                    <span className="font-medium">Ort. Compilation Rate</span>
                    <span className="text-[10.5px] font-mono text-[var(--text-muted)] tabular-nums">
                      {report.overall_summary.total_tests} test ({report.overall_summary.total_rl_tests} RL)
                    </span>
                  </div>
                  <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
                    <span
                      style={{ color: metricTextColor(report.overall_summary.avg_compilation_rate) }}
                      className="text-2xl font-bold"
                    >
                      %{report.overall_summary.avg_compilation_rate}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      ({report.overall_summary.total_tasks_succeeded}/{report.overall_summary.total_tasks_evaluated} görev)
                    </span>
                  </div>
                </div>
              </div>

              {/* TAB 1: Dataset-Based Comparison Report */}
              {activeTab === 'datasets' && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
                    <div className="px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        Veri Seti Bazlı Toplu Test Raporu
                      </span>
                      <span className="text-[11px] font-mono text-[var(--text-muted)]">
                        Dondurulmuş RL Profili: {report.frozen_rl_config.profile_name}
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 text-[var(--text-secondary)] text-left">
                            <th className="px-3.5 py-2.5 font-medium">Aşama / Veri Seti</th>
                            <th className="px-3 py-2.5 font-medium text-right">Görev</th>
                            <th className="px-3 py-2.5 font-medium text-right">Baz Cover</th>
                            <th className="px-3 py-2.5 font-medium text-right">Final Cover (+RL)</th>
                            <th className="px-3 py-2.5 font-medium text-right">Mutation Score</th>
                            <th className="px-3 py-2.5 font-medium text-right">Compilation</th>
                            <th className="px-3 py-2.5 font-medium text-right">Ort. Süre</th>
                            <th className="px-3.5 py-2.5 font-medium text-right">Test (RL)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-subtle)] font-mono tabular-nums">
                          {report.dataset_reports.map((ds) => (
                            <tr key={ds.dataset_id} className="hover:bg-[var(--bg-subtle)]/60">
                              <td className="px-3.5 py-2.5 font-sans">
                                <div className="flex items-center gap-2">
                                  <span
                                    style={stageBadgeStyle(ds.stage)}
                                    className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold border shrink-0"
                                  >
                                    Aşama {ds.stage}
                                  </span>
                                  <div>
                                    <div className="font-mono font-semibold text-[var(--text-primary)]">
                                      {ds.dataset_name}
                                    </div>
                                    <div className="text-[10.5px] text-[var(--text-muted)]">
                                      {ds.role_label}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="px-3 py-2.5 text-right text-[var(--text-secondary)]">
                                {ds.tasks_evaluated}/{ds.total_available}
                              </td>
                              <td className="px-3 py-2.5 text-right text-[var(--text-secondary)]">
                                %{ds.avg_baseline_cover_rate}
                              </td>
                              <td className="px-3 py-2.5 text-right">
                                <span
                                  style={{ color: metricTextColor(ds.avg_cover_rate) }}
                                  className="font-bold"
                                >
                                  %{ds.avg_cover_rate}
                                </span>
                                {ds.avg_rl_gain > 0 && (
                                  <span
                                    style={{ color: 'var(--sem-good-text)' }}
                                    className="ml-1 text-[10.5px]"
                                  >
                                    (+%{ds.avg_rl_gain})
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-2.5 text-right">
                                <span
                                  style={{ color: metricTextColor(ds.avg_mutation_score) }}
                                  className="font-bold"
                                >
                                  %{ds.avg_mutation_score}
                                </span>
                                <span className="block text-[10px] text-[var(--text-muted)]">
                                  {ds.total_mutants_killed}/{ds.total_mutants_evaluated} mutant
                                </span>
                              </td>
                              <td
                                style={{ color: metricTextColor(ds.avg_compilation_rate) }}
                                className="px-3 py-2.5 text-right font-semibold"
                              >
                                %{ds.avg_compilation_rate}
                              </td>
                              <td className="px-3 py-2.5 text-right text-[var(--text-primary)]">
                                {ds.avg_test_execution_time_ms} ms
                                <span className="block text-[10px] text-[var(--text-muted)]">
                                  top: {ds.total_test_execution_time_ms} ms
                                </span>
                              </td>
                              <td className="px-3.5 py-2.5 text-right text-[var(--text-primary)]">
                                {ds.total_tests_generated}{' '}
                                <span className="text-[var(--sem-loop-text)]">
                                  ({ds.total_rl_tests})
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Visual Dataset Comparison Bars */}
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                    <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
                      <h4 className="text-xs font-semibold text-[var(--text-primary)]">
                        Veri Setleri Karşılaştırma Grafiği (Cover Rate · Mutation Score · Compilation Rate)
                      </h4>
                      <div className="flex items-center gap-3 text-[11px] text-[var(--text-secondary)]">
                        <span className="inline-flex items-center gap-1">
                          <span
                            className="h-2.5 w-2.5 rounded-xs"
                            style={{ backgroundColor: 'var(--accent)' }}
                          />
                          Cover Rate
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span
                            className="h-2.5 w-2.5 rounded-xs"
                            style={{ backgroundColor: 'var(--sem-loop)' }}
                          />
                          Mutation Score
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span
                            className="h-2.5 w-2.5 rounded-xs"
                            style={{ backgroundColor: 'var(--sem-good)' }}
                          />
                          Compilation Rate
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {report.dataset_reports.map((ds) => (
                        <div
                          key={ds.dataset_id}
                          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-mono font-semibold text-[var(--text-primary)] truncate">
                              {ds.dataset_name}
                            </span>
                            <span
                              style={stageBadgeStyle(ds.stage)}
                              className="px-1.5 py-0.2 rounded text-[10px] font-mono border shrink-0"
                            >
                              {ds.stage_label}
                            </span>
                          </div>

                          {[
                            { label: 'Cover Rate', value: ds.avg_cover_rate, color: 'var(--accent)' },
                            {
                              label: 'Mutation Score',
                              value: ds.avg_mutation_score,
                              color: 'var(--sem-loop)',
                            },
                            {
                              label: 'Compilation Rate',
                              value: ds.avg_compilation_rate,
                              color: 'var(--sem-good)',
                            },
                          ].map((bar) => (
                            <div key={bar.label} className="space-y-1">
                              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                                <span className="font-sans text-[var(--text-secondary)]">
                                  {bar.label}
                                </span>
                                <span className="font-semibold text-[var(--text-primary)]">
                                  %{bar.value}
                                </span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-[var(--bg-surface)] overflow-hidden">
                                <div
                                  style={{
                                    width: `${Math.min(100, bar.value)}%`,
                                    backgroundColor: bar.color,
                                  }}
                                  className="h-full rounded-full transition-all duration-300"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: Per-Task Drilldown */}
              {activeTab === 'tasks' && (
                <div className="space-y-3">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setTaskDatasetFilter('all')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${btnBase} ${
                        taskDatasetFilter === 'all'
                          ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] border-[var(--accent-border)]'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                      }`}
                    >
                      Tümü ({allTaskRows.length})
                    </button>
                    {report.dataset_reports.map((ds) => (
                      <button
                        key={ds.dataset_id}
                        type="button"
                        onClick={() => setTaskDatasetFilter(ds.dataset_id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium font-mono border ${btnBase} ${
                          taskDatasetFilter === ds.dataset_id
                            ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] border-[var(--accent-border)]'
                            : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                        }`}
                      >
                        {ds.dataset_name} ({ds.tasks_evaluated})
                      </button>
                    ))}
                  </div>

                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] text-[var(--text-secondary)] text-left">
                            <th className="px-3.5 py-2.5 font-medium">Veri Seti</th>
                            <th className="px-3 py-2.5 font-medium">Görev / Fonksiyon</th>
                            <th className="px-3 py-2.5 font-medium text-right">Cover Rate</th>
                            <th className="px-3 py-2.5 font-medium text-right">Mutation</th>
                            <th className="px-3 py-2.5 font-medium text-right">Derleme</th>
                            <th className="px-3 py-2.5 font-medium text-right">Test Süresi</th>
                            <th className="px-3.5 py-2.5 font-medium text-right">Testler</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-subtle)] font-mono tabular-nums">
                          {filteredTasks.map((tr) => (
                            <tr
                              key={`${tr.dataset_id}_${tr.task_id}`}
                              className="hover:bg-[var(--bg-subtle)]/60"
                            >
                              <td className="px-3.5 py-2 whitespace-nowrap">
                                <span
                                  style={stageBadgeStyle(tr.stage)}
                                  className="px-1.5 py-0.5 rounded text-[10px] font-semibold border"
                                >
                                  {tr.dataset_name}
                                </span>
                              </td>
                              <td className="px-3 py-2">
                                <div className="text-[var(--text-primary)] font-semibold">
                                  {tr.entry_point}
                                </div>
                                <div className="text-[10.5px] text-[var(--text-muted)]">
                                  {tr.task_id}
                                </div>
                              </td>
                              <td className="px-3 py-2 text-right">
                                <span
                                  style={{ color: metricTextColor(tr.cover_rate) }}
                                  className="font-bold"
                                >
                                  %{tr.cover_rate}
                                </span>
                                {tr.rl_gain > 0 && (
                                  <span
                                    style={{ color: 'var(--sem-good-text)' }}
                                    className="ml-1 text-[10px]"
                                  >
                                    (+%{tr.rl_gain})
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-2 text-right">
                                <span
                                  style={{ color: metricTextColor(tr.mutation_score) }}
                                  className="font-semibold"
                                >
                                  %{tr.mutation_score}
                                </span>
                                <span className="ml-1 text-[10px] text-[var(--text-muted)]">
                                  ({tr.killed_mutants}/{tr.total_mutants})
                                </span>
                              </td>
                              <td
                                style={{ color: metricTextColor(tr.compilation_rate) }}
                                className="px-3 py-2 text-right font-semibold"
                              >
                                %{tr.compilation_rate}
                              </td>
                              <td className="px-3 py-2 text-right text-[var(--text-secondary)]">
                                {tr.test_execution_time_ms.toFixed(3)} ms
                              </td>
                              <td className="px-3.5 py-2 text-right text-[var(--text-primary)]">
                                {tr.total_tests}{' '}
                                <span className="text-[var(--sem-loop-text)]">
                                  ({tr.rl_test_count} RL)
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: Data Leakage Audit & Stage 1 RL Tuning */}
              {activeTab === 'protocol' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                  {/* Left: Anti-Data-Leakage Verification */}
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                        <ShieldCheck className="h-4 w-4" style={{ color: 'var(--sem-good)' }} />
                        Veri Sızıntısı (Data Leakage) Denetimi
                      </h4>
                      <span
                        style={{
                          backgroundColor: report.leakage_check.leakage_free
                            ? 'var(--sem-good-bg)'
                            : 'var(--sem-danger-bg)',
                          color: report.leakage_check.leakage_free
                            ? 'var(--sem-good-text)'
                            : 'var(--sem-danger-text)',
                          borderColor: report.leakage_check.leakage_free
                            ? 'var(--sem-good-border)'
                            : 'var(--sem-danger-border)',
                        }}
                        className="px-2 py-0.5 rounded-md text-[10.5px] font-semibold border"
                      >
                        {report.leakage_check.leakage_free ? 'DOĞRULANDI' : 'UYARI'}
                      </span>
                    </div>

                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {report.leakage_check.protocol_summary}
                    </p>

                    <div className="grid grid-cols-3 gap-2 font-mono text-center">
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2.5">
                        <div className="text-lg font-bold text-[var(--text-primary)]">
                          {report.leakage_check.total_unique_tasks}
                        </div>
                        <div className="text-[10.5px] font-sans text-[var(--text-muted)]">
                          Benzersiz Görev
                        </div>
                      </div>
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2.5">
                        <div
                          style={{ color: 'var(--sem-good-text)' }}
                          className="text-lg font-bold"
                        >
                          {report.leakage_check.exact_code_overlaps}
                        </div>
                        <div className="text-[10.5px] font-sans text-[var(--text-muted)]">
                          AST Kod Çakışması
                        </div>
                      </div>
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2.5">
                        <div
                          style={{ color: 'var(--sem-good-text)' }}
                          className="text-lg font-bold"
                        >
                          {report.leakage_check.entry_point_overlaps}
                        </div>
                        <div className="text-[10.5px] font-sans text-[var(--text-muted)]">
                          Fonksiyon Çakışması
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-xs space-y-1.5">
                      <div className="font-semibold text-[var(--text-primary)]">
                        Dondurulmuş RL Ödül Yapılandırması (Aşama 2 &amp; 3)
                      </div>
                      <div className="font-mono text-[11px] text-[var(--text-secondary)] grid grid-cols-2 gap-1.5">
                        <span>Profil: {report.frozen_rl_config.profile_name}</span>
                        <span>
                          α={report.frozen_rl_config.alpha} · γ={report.frozen_rl_config.gamma}
                        </span>
                        <span>
                          ε: {report.frozen_rl_config.epsilon_start} →{' '}
                          {report.frozen_rl_config.epsilon_end}
                        </span>
                        <span>
                          Ödül: +{report.frozen_rl_config.reward_new_line} / +
                          {report.frozen_rl_config.reward_full_cov}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Stage 1 TestGenEvalLite RL Reward Tuning */}
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
                    <div className="px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex items-center justify-between">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        Aşama 1: TestGenEvalLite RL Ödül Ayarlama Sonuçları
                      </span>
                      <span className="text-[10.5px] font-mono text-[var(--text-muted)]">
                        Sadece Dev Set
                      </span>
                    </div>

                    {report.tuning_candidates.length === 0 ? (
                      <div className="p-6 text-center text-xs text-[var(--text-muted)]">
                        Otomatik RL ödül ayarlaması devre dışı veya TestGenEvalLite seçilmedi; varsayılan profil kullanıldı.
                      </div>
                    ) : (
                      <div className="p-3.5 space-y-2.5">
                        {report.tuning_candidates.map((cand) => (
                          <div
                            key={cand.profile_name}
                            style={
                              cand.selected
                                ? {
                                    backgroundColor: 'var(--sem-good-bg)',
                                    borderColor: 'var(--sem-good-border)',
                                  }
                                : undefined
                            }
                            className={`rounded-xl border p-3 ${
                              cand.selected
                                ? ''
                                : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                                {cand.selected && (
                                  <CheckCircle2
                                    className="h-3.5 w-3.5"
                                    style={{ color: 'var(--sem-good)' }}
                                  />
                                )}
                                {cand.profile_name}
                              </span>
                              <span className="font-mono font-bold text-[var(--text-primary)] tabular-nums">
                                Skor: {cand.composite_score}
                              </span>
                            </div>
                            <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono text-[var(--text-secondary)] tabular-nums flex-wrap gap-1">
                              <span>Cover: %{cand.avg_cover_rate}</span>
                              <span>RL Artış: +%{cand.avg_rl_gain}</span>
                              <span>Mutasyon: %{cand.avg_mutation_score}</span>
                              <span>
                                α={cand.config.alpha} · Ödül={cand.config.reward_new_line}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
