import React, { useEffect, useState } from 'react';
import {
  X,
  Activity,
  Layers,
  FileCode,
  Gauge,
  BarChart3,
  Radar,
  Calculator,
  Download,
  AlertTriangle,
  CheckCircle2,
  MessageSquareText,
} from 'lucide-react';
import type { CodeMetricsResponse, MetricItem } from '../types';

interface MetricsModalProps {
  isOpen: boolean;
  onClose: () => void;
  metrics: CodeMetricsResponse | null;
  taskTitle: string;
}

const btnBase = 'active:scale-[0.98] transition-colors duration-150 focus-ring';

export const MetricsModal: React.FC<MetricsModalProps> = ({
  isOpen,
  onClose,
  metrics,
  taskTitle,
}) => {
  const [activeTab, setActiveTab] = useState<'cards' | 'kiviyat' | 'histogram' | 'halstead'>('cards');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [hoveredAxis, setHoveredAxis] = useState<number | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  if (!metrics) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="metrics-modal-loading-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        style={{ backgroundColor: 'var(--bg-backdrop)' }}
        className="fixed inset-0 z-50 flex items-center justify-center backdrop-blur-xs p-4"
      >
        <div
          style={{ boxShadow: 'var(--shadow-modal)' }}
          className="modal-enter w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center"
        >
          <div className="mx-auto mb-3 h-7 w-7 border-2 border-[var(--accent-border)] border-t-[var(--accent)] rounded-full animate-spin" />
          <h2 id="metrics-modal-loading-title" className="text-sm font-semibold text-[var(--text-primary)]">
            Kod metrikleri hesaplanıyor
          </h2>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Analiz tamamlandığında metrikler otomatik olarak görüntülenecektir.
          </p>
          <button
            type="button"
            onClick={onClose}
            className={`mt-4 px-4 py-1.5 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] ${btnBase}`}
          >
            Kapat
          </button>
        </div>
      </div>
    );
  }

  const filteredItems = (metrics.metric_items || []).filter((item) => {
    if (categoryFilter === 'all') return true;
    return item.category === categoryFilter;
  });

  const getStatusMeta = (status: MetricItem['status']) => {
    switch (status) {
      case 'good':
        return {
          railColor: 'var(--sem-good)',
          badge: (
            <span
              style={{
                backgroundColor: 'var(--sem-good-bg)',
                color: 'var(--sem-good-text)',
                borderColor: 'var(--sem-good-border)',
              }}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10.5px] font-medium border shrink-0"
            >
              <CheckCircle2 className="h-3 w-3" /> İdeal
            </span>
          ),
        };
      case 'warning':
        return {
          railColor: 'var(--sem-warn)',
          badge: (
            <span
              style={{
                backgroundColor: 'var(--sem-warn-bg)',
                color: 'var(--sem-warn-text)',
                borderColor: 'var(--sem-warn-border)',
              }}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10.5px] font-medium border shrink-0"
            >
              <AlertTriangle className="h-3 w-3" /> Dikkat
            </span>
          ),
        };
      case 'danger':
        return {
          railColor: 'var(--sem-danger)',
          badge: (
            <span
              style={{
                backgroundColor: 'var(--sem-danger-bg)',
                color: 'var(--sem-danger-text)',
                borderColor: 'var(--sem-danger-border)',
              }}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10.5px] font-medium border shrink-0"
            >
              <AlertTriangle className="h-3 w-3" /> Yüksek Risk
            </span>
          ),
        };
      default:
        return {
          railColor: 'var(--sem-neutral)',
          badge: (
            <span
              style={{
                backgroundColor: 'var(--sem-neutral-bg)',
                color: 'var(--sem-neutral-text)',
                borderColor: 'var(--sem-neutral-border)',
              }}
              className="inline-flex items-center px-1.5 py-0.5 rounded text-[10.5px] font-medium border shrink-0"
            >
              Standart
            </span>
          ),
        };
    }
  };

  const handleExportJson = () => {
    const jsonStr = JSON.stringify(metrics, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `metrics-${taskTitle.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Kiviyat Radar geometry
  const cx = 240;
  const cy = 188;
  const radius = 112;
  const axes = metrics.kiviyat_data || [];
  const axisCount = axes.length || 5;

  const getCoordinates = (index: number, val: number, customRadius = radius) => {
    const angle = (Math.PI * 2 * index) / axisCount - Math.PI / 2;
    const clamped = Math.max(0, Math.min(100, val));
    const r = (clamped / 100) * customRadius;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
      angle,
    };
  };

  const radarPolygonPoints = axes
    .map((axis, i) => {
      const coord = getCoordinates(i, axis.value);
      return `${coord.x},${coord.y}`;
    })
    .join(' ');

  const idealPolygonPoints = axes
    .map((axis, i) => {
      const coord = getCoordinates(i, axis.ideal ?? 80);
      return `${coord.x},${coord.y}`;
    })
    .join(' ');

  const miPct = Math.max(0, Math.min(100, metrics.maintainability_index));

  return (
    <div
      style={{ backgroundColor: 'var(--bg-backdrop)' }}
      className="fixed inset-0 z-50 flex items-center justify-center backdrop-blur-xs p-4"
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
        aria-labelledby="metrics-modal-title"
        style={{ boxShadow: 'var(--shadow-modal)' }}
        className="modal-enter relative flex flex-col h-[88vh] max-h-[840px] w-full max-w-5xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-chrome)] overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-3.5 bg-[var(--bg-chrome)] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              style={{
                backgroundColor: 'var(--accent-soft-bg)',
                borderColor: 'var(--accent-border)',
                color: 'var(--accent-text)',
              }}
              className="flex h-9 w-9 items-center justify-center rounded-xl border shrink-0"
            >
              <BarChart3 className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 id="metrics-modal-title" className="text-sm font-semibold text-[var(--text-primary)]">
                  Yazılım Metrikleri ve Kalite Analizi
                </h2>
                <span
                  style={{ color: 'var(--accent-text)' }}
                  className="text-xs font-mono bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-2 py-0.5 rounded-md truncate max-w-[300px]"
                >
                  {taskTitle}
                </span>
              </div>
              <p className="text-[11.5px] text-[var(--text-secondary)] mt-0.5">
                Radon, Halstead, McCabe CFG ve Source Monitor Kiviyat kalite değerlendirmesi
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportJson}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] border border-[var(--border-subtle)] ${btnBase}`}
            >
              <Download className="h-3.5 w-3.5 text-[var(--accent)]" />
              <span>JSON İndir</span>
            </button>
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

        {/* Top 4-KPI Summary Strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 px-5 py-3.5 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)] shrink-0">
          {/* KPI 1 */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[11.5px] text-[var(--text-secondary)]">
              <span className="flex items-center gap-1.5 font-medium">
                <Gauge className="h-3.5 w-3.5" style={{ color: 'var(--sem-good)' }} />
                Bakım İndeksi
              </span>
              <span
                style={{
                  backgroundColor: 'var(--sem-good-bg)',
                  color: 'var(--sem-good-text)',
                  borderColor: 'var(--sem-good-border)',
                }}
                className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold border tabular-nums"
              >
                {metrics.maintainability_rank}
              </span>
            </div>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-[var(--text-primary)] font-mono tabular-nums">
                {metrics.maintainability_index}
              </span>
              <span className="text-[11px] text-[var(--text-muted)] tabular-nums">/ 100</span>
            </div>
            <div className="mt-2 h-1.5 w-full rounded-full bg-[var(--bg-subtle)] overflow-hidden">
              <div
                style={{
                  width: `${miPct}%`,
                  backgroundColor:
                    miPct >= 65
                      ? 'var(--sem-good)'
                      : miPct >= 40
                      ? 'var(--sem-warn)'
                      : 'var(--sem-danger)',
                }}
                className="h-full rounded-full"
              />
            </div>
          </div>

          {/* KPI 2 */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[11.5px] text-[var(--text-secondary)]">
              <span className="flex items-center gap-1.5 font-medium">
                <Activity className="h-3.5 w-3.5" style={{ color: 'var(--sem-warn)' }} />
                Karmaşıklık V(G)
              </span>
              <span
                style={{
                  backgroundColor: 'var(--sem-warn-bg)',
                  color: 'var(--sem-warn-text)',
                  borderColor: 'var(--sem-warn-border)',
                }}
                className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold border tabular-nums"
              >
                {metrics.cyclomatic_complexity_rank}
              </span>
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-xl font-bold text-[var(--text-primary)] font-mono tabular-nums">
                {metrics.cyclomatic_complexity}
              </span>
              <span className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
                CFG: {metrics.cfg_complexity ?? metrics.cyclomatic_complexity}
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-secondary)] mt-1.5 tabular-nums">
              {metrics.decision_count} karar · {metrics.loop_count} döngü
            </p>
          </div>

          {/* KPI 3 */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[11.5px] text-[var(--text-secondary)]">
              <span className="flex items-center gap-1.5 font-medium">
                <FileCode className="h-3.5 w-3.5 text-[var(--accent)]" />
                Kaynak Satır
              </span>
              <span className="text-[10.5px] font-mono text-[var(--text-muted)] tabular-nums">
                LOC {metrics.loc}
              </span>
            </div>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-[var(--text-primary)] font-mono tabular-nums">
                {metrics.sloc}
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">SLOC</span>
            </div>
            <p className="text-[11px] text-[var(--text-secondary)] mt-1.5 tabular-nums">
              Mantıksal: {metrics.lloc} · Boş: {metrics.blank}
            </p>
          </div>

          {/* KPI 4 */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[11.5px] text-[var(--text-secondary)]">
              <span className="flex items-center gap-1.5 font-medium">
                <MessageSquareText className="h-3.5 w-3.5 text-[var(--accent)]" />
                Yorum Oranı
              </span>
              <span className="text-[10.5px] font-mono text-[var(--text-muted)] tabular-nums">
                {metrics.comments} satır
              </span>
            </div>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-[var(--text-primary)] font-mono tabular-nums">
                %{metrics.comment_ratio}
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-secondary)] mt-1.5">
              Kod içi açıklama yoğunluğu
            </p>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-5 py-2.5 bg-[var(--bg-chrome)] shrink-0 flex-wrap">
          <div
            role="tablist"
            aria-label="Metrik görünümleri"
            className="flex items-center gap-0.5 rounded-lg bg-[var(--bg-subtle)] p-0.5 border border-[var(--border-subtle)]"
          >
            {(
              [
                { id: 'cards', label: 'Özet Kartlar', icon: Layers, count: metrics.metric_items?.length ?? 0 },
                { id: 'kiviyat', label: 'Kiviyat (Radar)', icon: Radar },
                { id: 'histogram', label: 'Blok Histogramı', icon: BarChart3 },
                { id: 'halstead', label: 'Halstead', icon: Calculator },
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
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium ${btnBase} ${
                    isActive
                      ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] shadow-xs border border-[var(--accent-border)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                  {'count' in tab && (
                    <span className="text-[10.5px] font-mono opacity-75 tabular-nums">
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {activeTab === 'cards' && (
            <div className="flex items-center gap-1 text-xs">
              {(['all', 'lines', 'complexity', 'maintainability', 'halstead'] as const).map((cat) => (
                <button
                  type="button"
                  aria-pressed={categoryFilter === cat}
                  key={cat}
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium ${btnBase} ${
                    categoryFilter === cat
                      ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] border border-[var(--accent-border)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-transparent'
                  }`}
                >
                  {cat === 'all'
                    ? 'Tümü'
                    : cat === 'lines'
                    ? 'Satır'
                    : cat === 'complexity'
                    ? 'Karmaşıklık'
                    : cat === 'maintainability'
                    ? 'Bakım'
                    : 'Halstead'}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Main Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 bg-[var(--bg-canvas)]">
          {/* TAB 1: Metric Cards */}
          {activeTab === 'cards' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {filteredItems.map((item) => {
                const statusMeta = getStatusMeta(item.status);
                return (
                  <div
                    key={item.id}
                    style={{ borderLeftColor: statusMeta.railColor }}
                    className="rounded-xl border border-[var(--border-subtle)] border-l-3 bg-[var(--bg-surface)] p-3.5 flex flex-col justify-between hover:border-[var(--border-strong)] transition-colors duration-150"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-xs font-semibold text-[var(--text-primary)] leading-snug">
                          {item.name}
                        </h4>
                        {statusMeta.badge}
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] mt-1 line-clamp-2 leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                    <div className="mt-3 pt-2.5 border-t border-[var(--border-subtle)] flex items-baseline justify-between">
                      <span className="text-lg font-bold font-mono tabular-nums text-[var(--text-primary)]">
                        {typeof item.value === 'number' ? item.value.toLocaleString() : item.value}
                      </span>
                      <span className="text-[11px] font-mono text-[var(--text-muted)]">{item.unit}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 2: Kiviyat Radar */}
          {activeTab === 'kiviyat' && (
            <div className="grid grid-cols-1 md:grid-cols-[1.15fr_1fr] gap-5 items-center max-w-4xl mx-auto py-1">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex flex-col items-center">
                <svg
                  viewBox="0 0 480 370"
                  role="img"
                  aria-label="Kiviyat kalite radarı grafiği"
                  className="w-full max-w-[440px] h-auto overflow-visible"
                >
                  {/* Concentric Web Rings */}
                  {[0.25, 0.5, 0.75, 1.0].map((level, idx) => (
                    <g key={idx}>
                      <polygon
                        points={axes
                          .map((_, i) => {
                            const angle = (Math.PI * 2 * i) / axisCount - Math.PI / 2;
                            const r = level * radius;
                            return `${cx + r * Math.cos(angle)},${cy + r * Math.sin(angle)}`;
                          })
                          .join(' ')}
                        fill="none"
                        stroke={level === 1.0 ? 'var(--chart-grid-outer)' : 'var(--chart-grid)'}
                        strokeDasharray={level === 1.0 ? undefined : '3 3'}
                        strokeWidth="1"
                      />
                      <text
                        x={cx + 5}
                        y={cy - level * radius + 3}
                        fill="var(--chart-tick)"
                        fontSize="9"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {Math.round(level * 100)}
                      </text>
                    </g>
                  ))}

                  {/* Spokes */}
                  {axes.map((_, i) => {
                    const angle = (Math.PI * 2 * i) / axisCount - Math.PI / 2;
                    return (
                      <line
                        key={i}
                        x1={cx}
                        y1={cy}
                        x2={cx + radius * Math.cos(angle)}
                        y2={cy + radius * Math.sin(angle)}
                        stroke={hoveredAxis === i ? 'var(--accent)' : 'var(--chart-grid)'}
                        strokeWidth={hoveredAxis === i ? '1.5' : '1'}
                      />
                    );
                  })}

                  {/* Ideal Target Polygon */}
                  {axes.length > 0 && (
                    <polygon
                      points={idealPolygonPoints}
                      fill="none"
                      stroke="var(--sem-good)"
                      strokeOpacity="0.65"
                      strokeDasharray="4 4"
                      strokeWidth="1.5"
                    />
                  )}

                  {/* Active Code Polygon */}
                  {axes.length > 0 && (
                    <polygon
                      points={radarPolygonPoints}
                      fill="var(--accent)"
                      fillOpacity="0.18"
                      stroke="var(--accent)"
                      strokeWidth="2.2"
                      strokeLinejoin="round"
                    />
                  )}

                  {/* Data Vertices & Axis Labels */}
                  {axes.map((axis, i) => {
                    const coord = getCoordinates(i, axis.value);
                    const labelPos = getCoordinates(i, 100, radius + 24);
                    const cos = Math.cos(labelPos.angle);
                    const sin = Math.sin(labelPos.angle);
                    const textAnchor =
                      Math.abs(cos) < 0.2 ? 'middle' : cos > 0 ? 'start' : 'end';
                    const dyOffset = sin < -0.5 ? -6 : sin > 0.5 ? 10 : 0;
                    const isHovered = hoveredAxis === i;

                    return (
                      <g
                        key={i}
                        onMouseEnter={() => setHoveredAxis(i)}
                        onMouseLeave={() => setHoveredAxis(null)}
                        className="cursor-pointer"
                      >
                        <circle
                          cx={coord.x}
                          cy={coord.y}
                          r={isHovered ? 6 : 4.5}
                          fill="var(--accent)"
                          stroke="var(--bg-surface)"
                          strokeWidth="2"
                        />
                        <text
                          x={labelPos.x}
                          y={labelPos.y + dyOffset}
                          textAnchor={textAnchor}
                          fill={isHovered ? 'var(--text-primary)' : 'var(--chart-label)'}
                          fontSize="11"
                          fontWeight={isHovered ? '600' : '500'}
                        >
                          {axis.axis}
                        </text>
                        <text
                          x={labelPos.x}
                          y={labelPos.y + dyOffset + 14}
                          textAnchor={textAnchor}
                          fill={isHovered ? 'var(--accent-text)' : 'var(--chart-label-muted)'}
                          fontSize="10"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {axis.value}%
                        </text>
                      </g>
                    );
                  })}
                </svg>

                {/* Chart Legend */}
                <div className="flex items-center gap-5 text-[11px] text-[var(--text-secondary)] pt-1">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      style={{
                        backgroundColor: 'var(--accent-soft-bg)',
                        borderColor: 'var(--accent)',
                      }}
                      className="h-2.5 w-2.5 rounded-sm border"
                    />
                    Mevcut Kod
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      style={{ borderColor: 'var(--sem-good)' }}
                      className="h-0 w-4 border-t-2 border-dashed"
                    />
                    İdeal Hedef
                  </span>
                </div>
              </div>

              {/* Right Breakdown */}
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 flex flex-col justify-between h-full">
                <div>
                  <h4 className="text-sm font-semibold text-[var(--text-primary)] mb-1.5 flex items-center gap-2">
                    <Radar className="h-4 w-4 text-[var(--accent)]" />
                    Source Monitor / Kiviyat
                  </h4>
                  <p className="text-xs text-[var(--text-secondary)] mb-4 leading-relaxed">
                    Yazılım kalitesi 5 kritik eksende 0–100 ölçeğinde normalize edilir. Kesikli yeşil sınır ideal kalite hedefini gösterir.
                  </p>

                  <div className="space-y-2">
                    {axes.map((axis, i) => {
                      const isHovered = hoveredAxis === i;
                      const pct = Math.max(0, Math.min(100, axis.value));
                      return (
                        <div
                          key={i}
                          onMouseEnter={() => setHoveredAxis(i)}
                          onMouseLeave={() => setHoveredAxis(null)}
                          style={{
                            borderColor: isHovered ? 'var(--accent-border)' : 'var(--border-subtle)',
                            backgroundColor: isHovered ? 'var(--bg-active)' : 'var(--bg-subtle)',
                          }}
                          className="rounded-lg px-2.5 py-2 border transition-colors duration-150"
                        >
                          <div className="flex items-center justify-between text-xs gap-2">
                            <span className="text-[var(--text-primary)] font-medium">{axis.axis}</span>
                            <div className="flex items-center gap-2 tabular-nums shrink-0">
                              <span
                                style={{ color: 'var(--accent-text)' }}
                                className="font-mono font-semibold"
                              >
                                {axis.value}%
                              </span>
                              <span className="text-[var(--text-muted)] font-mono text-[10.5px]">
                                {axis.raw_value}
                              </span>
                            </div>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full rounded-full bg-[var(--bg-surface)] overflow-hidden">
                            <div
                              style={{
                                width: `${pct}%`,
                                backgroundColor:
                                  pct >= 70
                                    ? 'var(--sem-good)'
                                    : pct >= 40
                                    ? 'var(--accent)'
                                    : 'var(--sem-warn)',
                              }}
                              className="h-full rounded-full transition-all duration-300"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Block Complexity Histogram */}
          {activeTab === 'histogram' && (
            <div className="flex flex-col items-center justify-center py-4">
              <div className="w-full max-w-2xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <h4 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                    <BarChart3 className="h-4 w-4 text-[var(--accent)]" />
                    Radon Blok Karmaşıklık Histogramı
                  </h4>
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    McCabe A–F Ölçeği
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] mb-6">
                  Fonksiyon bloklarının döngüsel karmaşıklık derecelerine göre dağılımı.
                </p>

                <div className="relative">
                  <div className="pointer-events-none absolute inset-x-0 top-0 bottom-12 flex flex-col justify-between">
                    {[0, 1, 2, 3].map((i) => (
                      <div key={i} className="w-full border-t border-[var(--border-subtle)]" />
                    ))}
                  </div>

                  <div className="relative grid grid-cols-6 gap-3 items-end h-56 border-b border-[var(--border-strong)] pb-3">
                    {[
                      { rank: 'A', range: '1–5', desc: 'Çok Basit', color: 'var(--sem-good)' },
                      { rank: 'B', range: '6–10', desc: 'Basit', color: 'var(--accent)' },
                      { rank: 'C', range: '11–20', desc: 'Orta', color: 'var(--sem-warn)' },
                      { rank: 'D', range: '21–30', desc: 'Karmaşık', color: 'var(--sem-warn)' },
                      { rank: 'E', range: '31–40', desc: 'Yüksek', color: 'var(--sem-danger)' },
                      { rank: 'F', range: '41+', desc: 'Aşırı', color: 'var(--sem-danger)' },
                    ].map((item) => {
                      const count = metrics.complexity_histogram?.[item.rank] || 0;
                      const maxCount = Math.max(
                        ...Object.values(metrics.complexity_histogram || { A: 1 }),
                        1
                      );
                      const heightPct = count > 0 ? Math.max((count / maxCount) * 100, 16) : 3;

                      return (
                        <div
                          key={item.rank}
                          className="flex flex-col items-center gap-2 h-full justify-end"
                        >
                          <span
                            className="text-xs font-mono font-semibold tabular-nums"
                            style={{
                              color: count > 0 ? 'var(--text-primary)' : 'var(--text-muted)',
                            }}
                          >
                            {count}
                          </span>
                          <div className="flex-1 w-full flex items-end justify-center">
                            <div
                              style={{
                                height: `${heightPct}%`,
                                backgroundColor: count > 0 ? item.color : 'var(--bg-subtle)',
                              }}
                              className="w-full max-w-[46px] rounded-t-lg transition-[height] duration-300"
                            />
                          </div>
                          <div className="text-center pt-1">
                            <span className="text-xs font-mono font-semibold text-[var(--text-primary)] block">
                              {item.rank}
                            </span>
                            <span className="text-[10px] font-mono text-[var(--text-secondary)] block tabular-nums">
                              {item.range}
                            </span>
                            <span className="text-[9.5px] text-[var(--text-muted)] block">
                              {item.desc}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: Halstead */}
          {activeTab === 'halstead' && (
            <div className="flex flex-col gap-4 max-w-3xl mx-auto py-1">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                <h4 className="text-sm font-semibold text-[var(--text-primary)] mb-1 flex items-center gap-2">
                  <Calculator className="h-4 w-4 text-[var(--accent)]" />
                  Halstead Yazılım Bilimi Hesaplamaları
                </h4>
                <p className="text-xs text-[var(--text-secondary)] mb-4 leading-relaxed">
                  Maurice Halstead (1977) tarafından tanımlanan yazılım boyutu, algoritmik zorluk ve zihinsel çaba formülleri.
                </p>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 mb-5">
                  <div className="bg-[var(--bg-subtle)] rounded-xl p-3 border border-[var(--border-subtle)]">
                    <span className="text-[11px] text-[var(--text-secondary)] block">Farklı Operatör (η1)</span>
                    <span style={{ color: 'var(--accent-text)' }} className="text-lg font-bold font-mono tabular-nums">
                      {metrics.halstead?.h1}
                    </span>
                  </div>
                  <div className="bg-[var(--bg-subtle)] rounded-xl p-3 border border-[var(--border-subtle)]">
                    <span className="text-[11px] text-[var(--text-secondary)] block">Farklı Operand (η2)</span>
                    <span style={{ color: 'var(--accent-text)' }} className="text-lg font-bold font-mono tabular-nums">
                      {metrics.halstead?.h2}
                    </span>
                  </div>
                  <div className="bg-[var(--bg-subtle)] rounded-xl p-3 border border-[var(--border-subtle)]">
                    <span className="text-[11px] text-[var(--text-secondary)] block">Toplam Operatör (N1)</span>
                    <span className="text-lg font-bold font-mono tabular-nums text-[var(--text-primary)]">
                      {metrics.halstead?.N1}
                    </span>
                  </div>
                  <div className="bg-[var(--bg-subtle)] rounded-xl p-3 border border-[var(--border-subtle)]">
                    <span className="text-[11px] text-[var(--text-secondary)] block">Toplam Operand (N2)</span>
                    <span className="text-lg font-bold font-mono tabular-nums text-[var(--text-primary)]">
                      {metrics.halstead?.N2}
                    </span>
                  </div>
                </div>

                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)] text-left">
                      <th className="py-2 font-medium">Metrik Adı</th>
                      <th className="py-2 font-medium">Formül</th>
                      <th className="py-2 text-right font-medium">Değer</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] font-mono tabular-nums">
                    <tr className="hover:bg-[var(--bg-subtle)]/60">
                      <td className="py-2.5 text-[var(--text-primary)] font-sans">Program Kelime Dağarcığı (η)</td>
                      <td className="py-2.5 text-[var(--text-muted)]">η = η1 + η2</td>
                      <td className="py-2.5 text-right text-[var(--text-primary)] font-semibold">{metrics.halstead?.vocabulary}</td>
                    </tr>
                    <tr className="hover:bg-[var(--bg-subtle)]/60">
                      <td className="py-2.5 text-[var(--text-primary)] font-sans">Program Uzunluğu (N)</td>
                      <td className="py-2.5 text-[var(--text-muted)]">N = N1 + N2</td>
                      <td className="py-2.5 text-right text-[var(--text-primary)] font-semibold">{metrics.halstead?.length}</td>
                    </tr>
                    <tr className="hover:bg-[var(--bg-subtle)]/60">
                      <td className="py-2.5 text-[var(--text-primary)] font-sans">Program Hacmi (V)</td>
                      <td className="py-2.5 text-[var(--text-muted)]">V = N · log₂(η)</td>
                      <td className="py-2.5 text-right text-[var(--text-primary)] font-semibold">{metrics.halstead?.volume} bit</td>
                    </tr>
                    <tr className="hover:bg-[var(--bg-subtle)]/60">
                      <td className="py-2.5 text-[var(--text-primary)] font-sans">Zorluk Derecesi (D)</td>
                      <td className="py-2.5 text-[var(--text-muted)]">D = (η1 / 2) · (N2 / η2)</td>
                      <td style={{ color: 'var(--sem-warn-text)' }} className="py-2.5 text-right font-semibold">{metrics.halstead?.difficulty}</td>
                    </tr>
                    <tr className="hover:bg-[var(--bg-subtle)]/60">
                      <td className="py-2.5 text-[var(--text-primary)] font-sans">Gereken Çaba (E)</td>
                      <td className="py-2.5 text-[var(--text-muted)]">E = D · V</td>
                      <td className="py-2.5 text-right text-[var(--text-primary)] font-semibold">{metrics.halstead?.effort} adım</td>
                    </tr>
                    <tr className="hover:bg-[var(--bg-subtle)]/60">
                      <td className="py-2.5 text-[var(--text-primary)] font-sans">Programlama Süresi (T)</td>
                      <td className="py-2.5 text-[var(--text-muted)]">T = E / 18</td>
                      <td style={{ color: 'var(--sem-good-text)' }} className="py-2.5 text-right font-semibold">{metrics.halstead?.time} sn</td>
                    </tr>
                    <tr className="hover:bg-[var(--bg-subtle)]/60">
                      <td className="py-2.5 text-[var(--text-primary)] font-sans">Tahmini Hata Sayısı (B)</td>
                      <td className="py-2.5 text-[var(--text-muted)]">B = V / 3000</td>
                      <td style={{ color: 'var(--accent-text)' }} className="py-2.5 text-right font-semibold">{metrics.halstead?.bugs} hata</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
