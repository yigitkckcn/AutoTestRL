import React, { useState } from 'react';
import {
  Dna,
  Timer,
  FileCheck2,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';
import type { TestQualitySummary } from '../types';

interface Story5QualityTabProps {
  quality: TestQualitySummary;
}

const btnBase = 'active:scale-[0.98] transition-colors duration-150 focus-ring';

function scoreColorText(score: number): string {
  if (score >= 80) return 'var(--sem-good-text)';
  if (score >= 50) return 'var(--sem-warn-text)';
  return 'var(--sem-danger-text)';
}

function scoreColorBar(score: number): string {
  if (score >= 80) return 'var(--sem-good)';
  if (score >= 50) return 'var(--sem-warn)';
  return 'var(--sem-danger)';
}

export const Story5QualityTab: React.FC<Story5QualityTabProps> = ({ quality }) => {
  const [mutantFilter, setMutantFilter] = useState<'all' | 'killed' | 'survived' | 'timeout'>('all');

  const { mutation, execution_time, compilation } = quality;

  const filteredMutants = mutation.mutants.filter((m) => {
    if (mutantFilter === 'all') return true;
    return m.status === mutantFilter;
  });

  const maxPerTestMs = Math.max(
    ...execution_time.per_test_times.map((t) => t.duration_ms),
    0.001
  );

  return (
    <div className="space-y-4">
      {/* Top 3-Card Story-5 Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {/* Card 1: Mutation Score */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div
                style={{
                  backgroundColor: 'var(--sem-loop-bg)',
                  borderColor: 'var(--sem-loop-border)',
                  color: 'var(--sem-loop-text)',
                }}
                className="flex h-7 w-7 items-center justify-center rounded-lg border shrink-0"
              >
                <Dna className="h-3.5 w-3.5" />
              </div>
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                Mutation Score
              </span>
            </div>
            <span className="text-[10.5px] font-mono text-[var(--text-muted)] tabular-nums">
              {mutation.total_mutants} mutant
            </span>
          </div>

          <div className="mt-2.5 flex items-baseline gap-2">
            <span
              style={{ color: scoreColorText(mutation.mutation_score) }}
              className="text-2xl font-bold font-mono tabular-nums"
            >
              %{mutation.mutation_score}
            </span>
            <span className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
              ({mutation.killed_mutants + mutation.timeout_mutants}/{mutation.total_mutants} yakalandı)
            </span>
          </div>

          <div className="mt-2 h-1.5 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
            <div
              style={{
                width: `${Math.min(100, mutation.mutation_score)}%`,
                backgroundColor: scoreColorBar(mutation.mutation_score),
              }}
              className="h-full rounded-full transition-all duration-300"
            />
          </div>

          <div className="mt-2.5 flex items-center gap-2 flex-wrap text-[11px] font-mono tabular-nums">
            <span
              style={{
                backgroundColor: 'var(--sem-good-bg)',
                color: 'var(--sem-good-text)',
                borderColor: 'var(--sem-good-border)',
              }}
              className="px-1.5 py-0.5 rounded border"
            >
              Öldürülen: {mutation.killed_mutants}
            </span>
            <span
              style={{
                backgroundColor: 'var(--sem-danger-bg)',
                color: 'var(--sem-danger-text)',
                borderColor: 'var(--sem-danger-border)',
              }}
              className="px-1.5 py-0.5 rounded border"
            >
              Yaşayan: {mutation.survived_mutants}
            </span>
            {mutation.timeout_mutants > 0 && (
              <span
                style={{
                  backgroundColor: 'var(--sem-warn-bg)',
                  color: 'var(--sem-warn-text)',
                  borderColor: 'var(--sem-warn-border)',
                }}
                className="px-1.5 py-0.5 rounded border"
              >
                Zaman Aşımı: {mutation.timeout_mutants}
              </span>
            )}
          </div>
        </div>

        {/* Card 2: Test Execution Time */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div
                style={{
                  backgroundColor: 'var(--accent-soft-bg)',
                  borderColor: 'var(--accent-border)',
                  color: 'var(--accent-text)',
                }}
                className="flex h-7 w-7 items-center justify-center rounded-lg border shrink-0"
              >
                <Timer className="h-3.5 w-3.5" />
              </div>
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                Test Execution Time
              </span>
            </div>
            <span className="text-[10.5px] font-mono text-[var(--text-muted)] tabular-nums">
              {execution_time.per_test_times.length} test
            </span>
          </div>

          <div className="mt-2.5 flex items-baseline gap-2">
            <span
              style={{ color: 'var(--accent-text)' }}
              className="text-2xl font-bold font-mono tabular-nums"
            >
              {execution_time.total_test_time_ms} ms
            </span>
            <span className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
              (Ort: {execution_time.avg_test_time_ms} ms)
            </span>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-[10.5px] text-[var(--text-secondary)] font-mono tabular-nums">
            <div className="rounded-lg bg-[var(--bg-subtle)] px-2 py-1 border border-[var(--border-subtle)] whitespace-nowrap truncate" title={`Kullanıcı: ${execution_time.user_tests_time_ms} ms`}>
              Kullanıcı: <strong className="text-[var(--text-primary)]">{execution_time.user_tests_time_ms} ms</strong>
            </div>
            <div className="rounded-lg bg-[var(--bg-subtle)] px-2 py-1 border border-[var(--border-subtle)] whitespace-nowrap truncate" title={`RL: ${execution_time.rl_tests_time_ms} ms`}>
              RL: <strong className="text-[var(--text-primary)]">{execution_time.rl_tests_time_ms} ms</strong>
            </div>
            <div className="rounded-lg bg-[var(--bg-subtle)] px-2 py-1 border border-[var(--border-subtle)] whitespace-nowrap truncate" title={`Min / Maks: ${execution_time.min_test_time_ms} / ${execution_time.max_test_time_ms} ms`}>
              Min/Maks: <strong className="text-[var(--text-primary)]">{execution_time.min_test_time_ms}/{execution_time.max_test_time_ms}</strong>
            </div>
            <div className="rounded-lg bg-[var(--bg-subtle)] px-2 py-1 border border-[var(--border-subtle)] whitespace-nowrap truncate" title={`Mutasyon: ${execution_time.mutation_time_ms} ms`}>
              Mutasyon: <strong className="text-[var(--text-primary)]">{execution_time.mutation_time_ms} ms</strong>
            </div>
          </div>
        </div>

        {/* Card 3: Compilation Rate */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div
                style={{
                  backgroundColor:
                    compilation.compilation_rate >= 80
                      ? 'var(--sem-good-bg)'
                      : 'var(--sem-danger-bg)',
                  borderColor:
                    compilation.compilation_rate >= 80
                      ? 'var(--sem-good-border)'
                      : 'var(--sem-danger-border)',
                  color:
                    compilation.compilation_rate >= 80
                      ? 'var(--sem-good-text)'
                      : 'var(--sem-danger-text)',
                }}
                className="flex h-7 w-7 items-center justify-center rounded-lg border shrink-0"
              >
                <FileCheck2 className="h-3.5 w-3.5" />
              </div>
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                Compilation Rate
              </span>
            </div>
            <span className="text-[10.5px] font-mono text-[var(--text-muted)] tabular-nums">
              {compilation.compiled_count}/{compilation.total_checked} birim
            </span>
          </div>

          <div className="mt-2.5 flex items-baseline gap-2">
            <span
              style={{ color: scoreColorText(compilation.compilation_rate) }}
              className="text-2xl font-bold font-mono tabular-nums"
            >
              %{compilation.compilation_rate}
            </span>
            <span className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
              ({compilation.failed_count} hata)
            </span>
          </div>

          <div className="mt-2 h-1.5 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
            <div
              style={{
                width: `${Math.min(100, compilation.compilation_rate)}%`,
                backgroundColor: scoreColorBar(compilation.compilation_rate),
              }}
              className="h-full rounded-full transition-all duration-300"
            />
          </div>

          <div className="mt-2.5 flex items-center gap-2 flex-wrap text-[11px] font-mono tabular-nums">
            <span
              style={
                compilation.source_compiled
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
              className="px-1.5 py-0.5 rounded border"
            >
              Kaynak: {compilation.source_compiled ? 'Derlendi' : 'Hata'}
            </span>
            <span className="text-[var(--text-secondary)]">
              Kullanıcı: <strong>%{compilation.user_compilation_rate}</strong> · RL:{' '}
              <strong>%{compilation.rl_compilation_rate}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Middle 2-Column Section: Mutation Operators + Per-Test Execution Time Bars */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        {/* Left: Mutation Operator Breakdown */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--text-primary)]">
              Mutasyon Operatörü Dağılımı
            </span>
            <span className="text-[10.5px] font-mono text-[var(--text-muted)]">
              AST Operatörleri
            </span>
          </div>
          <div className="p-3.5 space-y-2.5">
            {mutation.operators.length === 0 ? (
              <div className="py-6 text-center text-xs text-[var(--text-muted)]">
                Bu kod için üretilebilir AST mutantı bulunamadı.
              </div>
            ) : (
              mutation.operators.map((op) => {
                const detectedPct =
                  op.total > 0 ? ((op.killed + op.timeout) / op.total) * 100 : 0;
                return (
                  <div
                    key={op.operator}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-[var(--text-primary)] truncate">
                        {op.label}
                      </span>
                      <span
                        style={{ color: scoreColorText(op.score) }}
                        className="font-mono font-bold tabular-nums shrink-0"
                      >
                        %{op.score}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full rounded-full bg-[var(--bg-surface)] overflow-hidden flex">
                      <div
                        style={{
                          width: `${detectedPct}%`,
                          backgroundColor: 'var(--sem-good)',
                        }}
                        className="h-full"
                      />
                      <div
                        style={{
                          width: `${Math.max(0, 100 - detectedPct)}%`,
                          backgroundColor: 'var(--sem-danger)',
                          opacity: 0.45,
                        }}
                        className="h-full"
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[10.5px] font-mono text-[var(--text-secondary)] tabular-nums">
                      <span>
                        Öldürülen: <strong>{op.killed}</strong>
                        {op.timeout > 0 ? ` · Zaman Aşımı: ${op.timeout}` : ''}
                      </span>
                      <span>
                        Yaşayan: <strong>{op.survived}</strong> / {op.total}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Test Execution Time Profile & Compilation Units */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                Test Yürütme Süresi Profili (ms)
              </span>
              <span className="text-[10.5px] font-mono text-[var(--text-muted)] tabular-nums">
                Toplam: {execution_time.total_test_time_ms} ms
              </span>
            </div>
            <div className="p-3.5 space-y-2 max-h-56 overflow-y-auto">
              {execution_time.per_test_times.length === 0 ? (
                <div className="py-5 text-center text-xs text-[var(--text-muted)]">
                  Ölçülecek test yürütmesi bulunamadı.
                </div>
              ) : (
                execution_time.per_test_times.map((pt) => {
                  const pct = Math.max(4, Math.min(100, (pt.duration_ms / maxPerTestMs) * 100));
                  return (
                    <div key={pt.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            style={
                              pt.source === 'rl'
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
                            className="px-1.5 py-0.2 rounded text-[9.5px] font-mono font-medium border shrink-0"
                          >
                            {pt.source === 'rl' ? 'RL' : 'Test'}
                          </span>
                          <span className="text-[var(--text-primary)] truncate font-medium">
                            {pt.name}
                          </span>
                        </div>
                        <span className="font-mono text-[var(--text-secondary)] tabular-nums shrink-0">
                          {pt.duration_ms.toFixed(3)} ms
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                        <div
                          style={{
                            width: `${pct}%`,
                            backgroundColor:
                              pt.source === 'rl' ? 'var(--sem-loop)' : 'var(--accent)',
                          }}
                          className="h-full rounded-full"
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Compilation Verification Units */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                Derleme Doğrulama (Compilation Rate)
              </span>
              <span
                style={{ color: scoreColorText(compilation.compilation_rate) }}
                className="text-[11px] font-mono font-semibold tabular-nums"
              >
                %{compilation.compilation_rate}
              </span>
            </div>
            <div className="p-3 max-h-48 overflow-y-auto space-y-1.5">
              {compilation.details.map((unit) => (
                <div
                  key={unit.id}
                  style={
                    unit.compiled
                      ? {
                          backgroundColor: 'var(--bg-subtle)',
                          borderColor: 'var(--border-subtle)',
                        }
                      : {
                          backgroundColor: 'var(--sem-danger-bg)',
                          borderColor: 'var(--sem-danger-border)',
                        }
                  }
                  className="rounded-lg border px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {unit.compiled ? (
                      <CheckCircle2
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: 'var(--sem-good)' }}
                      />
                    ) : (
                      <XCircle
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: 'var(--sem-danger)' }}
                      />
                    )}
                    <span className="font-medium text-[var(--text-primary)] truncate">
                      {unit.name}
                    </span>
                    {!unit.compiled && unit.error_message && (
                      <span
                        style={{ color: 'var(--sem-danger-text)' }}
                        className="font-mono text-[10.5px] truncate"
                        title={unit.error_message}
                      >
                        {unit.error_line ? `L${unit.error_line}: ` : ''}
                        {unit.error_message}
                      </span>
                    )}
                  </div>
                  <span
                    style={{
                      color: unit.compiled ? 'var(--sem-good-text)' : 'var(--sem-danger-text)',
                    }}
                    className="font-mono text-[10.5px] font-medium shrink-0"
                  >
                    {unit.compiled ? 'OK' : 'Hata'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom: Mutant Inspection Table */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-semibold text-[var(--text-primary)]">
            Üretilen Mutantlar ({mutation.mutants.length})
          </span>
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'all', label: `Tümü (${mutation.mutants.length})` },
                { id: 'killed', label: `Öldürülen (${mutation.killed_mutants})` },
                { id: 'survived', label: `Yaşayan (${mutation.survived_mutants})` },
                { id: 'timeout', label: `Zaman Aşımı (${mutation.timeout_mutants})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setMutantFilter(f.id)}
                className={`px-2 py-1 rounded-md text-[11px] font-medium border ${btnBase} ${
                  mutantFilter === f.id
                    ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] border-[var(--accent-border)]'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filteredMutants.length === 0 ? (
          <div className="p-6 text-center text-xs text-[var(--text-muted)]">
            Seçili filtreye uygun mutant bulunamadı.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 text-[var(--text-secondary)] text-left">
                  <th className="px-3.5 py-2 font-medium">ID</th>
                  <th className="px-3 py-2 font-medium">Operatör</th>
                  <th className="px-3 py-2 font-medium">Satır</th>
                  <th className="px-3 py-2 font-medium">Mutasyon Değişikliği</th>
                  <th className="px-3 py-2 font-medium">Durum</th>
                  <th className="px-3 py-2 font-medium">Öldüren Test</th>
                  <th className="px-3.5 py-2 font-medium text-right">Süre</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filteredMutants.map((m) => (
                  <tr key={m.id} className="hover:bg-[var(--bg-subtle)]/60">
                    <td className="px-3.5 py-2 font-mono font-semibold text-[var(--text-primary)] whitespace-nowrap">
                      {m.id}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <span
                        style={{
                          backgroundColor: 'var(--sem-loop-bg)',
                          color: 'var(--sem-loop-text)',
                          borderColor: 'var(--sem-loop-border)',
                        }}
                        className="inline-flex items-center px-1.5 py-0.5 rounded text-[10.5px] font-mono font-medium border"
                        title={m.operator_label}
                      >
                        {m.operator}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono text-[var(--text-secondary)] tabular-nums whitespace-nowrap">
                      L{m.line}
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px] max-w-[360px]">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <code className="px-1.5 py-0.5 rounded bg-[var(--bg-code)] border border-[var(--border-subtle)] text-[var(--text-secondary)] truncate max-w-[160px]" title={m.original}>
                          {m.original}
                        </code>
                        <ArrowRight className="h-3 w-3 text-[var(--text-muted)] shrink-0" />
                        <code
                          style={{
                            backgroundColor: 'var(--sem-warn-bg)',
                            borderColor: 'var(--sem-warn-border)',
                            color: 'var(--text-primary)',
                          }}
                          className="px-1.5 py-0.5 rounded border truncate max-w-[160px]"
                          title={m.mutated}
                        >
                          {m.mutated}
                        </code>
                      </div>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {m.status === 'killed' ? (
                        <span
                          style={{ color: 'var(--sem-good-text)' }}
                          className="inline-flex items-center gap-1 font-medium"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Öldürüldü
                        </span>
                      ) : m.status === 'timeout' ? (
                        <span
                          style={{ color: 'var(--sem-warn-text)' }}
                          className="inline-flex items-center gap-1 font-medium"
                        >
                          <Clock className="h-3.5 w-3.5" />
                          Zaman Aşımı
                        </span>
                      ) : m.status === 'compile_error' ? (
                        <span
                          style={{ color: 'var(--text-muted)' }}
                          className="inline-flex items-center gap-1 font-medium"
                        >
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Geçersiz
                        </span>
                      ) : (
                        <span
                          style={{ color: 'var(--sem-danger-text)' }}
                          className="inline-flex items-center gap-1 font-medium"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Yaşadı
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-[var(--text-secondary)] font-mono text-[11px] max-w-[160px] truncate" title={m.killed_by || ''}>
                      {m.killed_by || '—'}
                    </td>
                    <td className="px-3.5 py-2 text-right font-mono tabular-nums text-[var(--text-secondary)] whitespace-nowrap">
                      {m.duration_ms.toFixed(2)} ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
