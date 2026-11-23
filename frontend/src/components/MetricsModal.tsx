import React, { useState } from 'react';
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
  Info,
  HelpCircle,
} from 'lucide-react';
import { CodeMetricsResponse, MetricItem } from '../types';

interface MetricsModalProps {
  isOpen: boolean;
  onClose: () => void;
  metrics: CodeMetricsResponse | null;
  taskTitle: string;
}

export const MetricsModal: React.FC<MetricsModalProps> = ({
  isOpen,
  onClose,
  metrics,
  taskTitle,
}) => {
  const [activeTab, setActiveTab] = useState<'cards' | 'kiviyat' | 'histogram' | 'halstead'>('cards');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  if (!isOpen || !metrics) return null;

  const filteredItems = (metrics.metric_items || []).filter((item) => {
    if (categoryFilter === 'all') return true;
    return item.category === categoryFilter;
  });

  const getStatusBadge = (status: MetricItem['status']) => {
    switch (status) {
      case 'good':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
            <CheckCircle2 className="h-3 w-3" /> İdeal
          </span>
        );
      case 'warning':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-500/20 text-amber-400 border border-amber-500/30">
            <AlertTriangle className="h-3 w-3" /> Dikkat
          </span>
        );
      case 'danger':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-500/20 text-rose-400 border border-rose-500/30">
            <AlertTriangle className="h-3 w-3" /> Yüksek Risk
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-slate-800 text-slate-300 border border-slate-700">
            Standart
          </span>
        );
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

  // Kiviyat Radar Chart calculation (Center at 150, 150; Radius 100)
  const cx = 160;
  const cy = 160;
  const radius = 110;
  const axes = metrics.kiviyat_data || [];
  const axisCount = axes.length || 5;

  const getCoordinates = (index: number, val: number) => {
    const angle = (Math.PI * 2 * index) / axisCount - Math.PI / 2;
    const r = (val / 100) * radius;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const radarPolygonPoints = axes
    .map((axis, i) => {
      const coord = getCoordinates(i, axis.value);
      return `${coord.x},${coord.y}`;
    })
    .join(' ');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="flex flex-col h-[90vh] w-full max-w-5xl rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4 bg-slate-950/70">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-sky-500 to-emerald-500 p-0.5 shadow-lg shadow-indigo-500/20">
              <div className="flex h-full w-full items-center justify-center rounded-[10px] bg-slate-950">
                <BarChart3 className="h-5 w-5 text-sky-400" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white">Yazılım Metrikleri & Kalite Analizörü</h2>
                <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-400 border border-emerald-500/30">
                  User Story-2
                </span>
                <span className="text-xs text-slate-400 font-mono">({taskTitle})</span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Radon, Halstead, McCabe CFG ve Source Monitor / Kiviyat analizi
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleExportJson}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 border border-slate-700 transition-colors"
            >
              <Download className="h-3.5 w-3.5 text-sky-400" /> Rapor İndir (JSON)
            </button>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Top KPI Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-6 pb-3 border-b border-slate-800/80 bg-slate-950/40 shrink-0">
          {/* Card 1: Maintainability Index */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="flex items-center gap-1">
                <Gauge className="h-3.5 w-3.5 text-emerald-400" /> Bakım İndeksi (MI)
              </span>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-400">
                Derece: {metrics.maintainability_rank}
              </span>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-white font-mono">{metrics.maintainability_index}</span>
              <span className="text-xs text-slate-500">/ 100</span>
            </div>
            <div className="text-[11px] text-emerald-400/90 mt-1 font-medium">
              {metrics.maintainability_index >= 65 ? '✓ Kolay Bakım Yapılabilir' : '⚠️ Refaktör Önerilir'}
            </div>
          </div>

          {/* Card 2: Cyclomatic Complexity */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="flex items-center gap-1">
                <Activity className="h-3.5 w-3.5 text-amber-400" /> Döngüsel Karmaşıklık
              </span>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-400">
                Radon: {metrics.cyclomatic_complexity_rank}
              </span>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-white font-mono">{metrics.cyclomatic_complexity}</span>
              <span className="text-xs text-slate-500 font-mono">CFG: {metrics.cfg_complexity ?? metrics.cyclomatic_complexity}</span>
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              McCabe Yürütme Yolu Sayısı
            </div>
          </div>

          {/* Card 3: Halstead Volume & Bugs */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="flex items-center gap-1">
                <Calculator className="h-3.5 w-3.5 text-sky-400" /> Halstead Hacmi
              </span>
              <span className="text-[10px] font-mono text-slate-400">Bugs: {metrics.halstead?.bugs}</span>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-white font-mono">{metrics.halstead?.volume}</span>
              <span className="text-xs text-slate-500">bit</span>
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              Tahmini Süre: <strong className="text-slate-300">{metrics.halstead?.time} sn</strong>
            </div>
          </div>

          {/* Card 4: Source Lines & Comments */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5 flex flex-col justify-between">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="flex items-center gap-1">
                <FileCode className="h-3.5 w-3.5 text-purple-400" /> Kod Satırları (SLOC)
              </span>
              <span className="text-[10px] font-mono text-purple-400">LOC: {metrics.loc}</span>
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-white font-mono">{metrics.sloc}</span>
              <span className="text-xs text-slate-500">satır</span>
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              Yorum Oranı: <strong className="text-emerald-400">%{metrics.comment_ratio}</strong> ({metrics.comments} satır)
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-2.5 bg-slate-950/20 shrink-0">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('cards')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === 'cards'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Layers className="h-3.5 w-3.5" /> Metrik Listesi ({metrics.metric_items?.length || 16})
            </button>
            <button
              onClick={() => setActiveTab('kiviyat')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === 'kiviyat'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Radar className="h-3.5 w-3.5" /> Source Monitor Kiviyat Grafiği
            </button>
            <button
              onClick={() => setActiveTab('histogram')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === 'histogram'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" /> Blok Histogramı
            </button>
            <button
              onClick={() => setActiveTab('halstead')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                activeTab === 'halstead'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Calculator className="h-3.5 w-3.5" /> Halstead Detayları
            </button>
          </div>

          {activeTab === 'cards' && (
            <div className="flex items-center gap-1 text-xs">
              <span className="text-slate-500 mr-1">Filtre:</span>
              {['all', 'lines', 'complexity', 'maintainability', 'halstead'].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium capitalize transition-colors ${
                    categoryFilter === cat
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:bg-slate-800'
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

        {/* Main Content Area */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-900/30">
          {/* TAB 1: Metric Cards */}
          {activeTab === 'cards' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 flex flex-col justify-between hover:border-slate-700 transition-all hover:shadow-lg"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-semibold text-slate-300">{item.name}</h4>
                      {getStatusBadge(item.status)}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">{item.description}</p>
                  </div>
                  <div className="mt-3 pt-3 border-t border-slate-800/80 flex items-baseline justify-between">
                    <span className="text-xl font-bold font-mono text-white">
                      {typeof item.value === 'number' ? item.value.toLocaleString() : item.value}
                    </span>
                    <span className="text-xs font-mono text-slate-400">{item.unit}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 2: Source Monitor Kiviyat Diagram */}
          {activeTab === 'kiviyat' && (
            <div className="flex flex-col lg:flex-row items-center gap-8 justify-center py-4">
              <div className="relative">
                <svg width="340" height="340" className="overflow-visible">
                  {/* Concentric Circles / Webs */}
                  {[0.25, 0.5, 0.75, 1.0].map((level, idx) => (
                    <polygon
                      key={idx}
                      points={axes
                        .map((_, i) => {
                          const angle = (Math.PI * 2 * i) / axisCount - Math.PI / 2;
                          const r = level * radius;
                          return `${cx + r * Math.cos(angle)},${cy + r * Math.sin(angle)}`;
                        })
                        .join(' ')}
                      fill="none"
                      stroke="#334155"
                      strokeDasharray={level === 1.0 ? 'none' : '3 3'}
                      strokeWidth="1"
                    />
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
                        stroke="#334155"
                        strokeWidth="1"
                      />
                    );
                  })}

                  {/* Shaded Data Polygon */}
                  <polygon
                    points={radarPolygonPoints}
                    fill="rgba(56, 189, 248, 0.25)"
                    stroke="#38bdf8"
                    strokeWidth="2.5"
                  />

                  {/* Data Points */}
                  {axes.map((axis, i) => {
                    const coord = getCoordinates(i, axis.value);
                    return (
                      <circle
                        key={i}
                        cx={coord.x}
                        cy={coord.y}
                        r="4.5"
                        fill="#38bdf8"
                        stroke="#0f172a"
                        strokeWidth="2"
                      />
                    );
                  })}
                </svg>
              </div>

              {/* Legend & Details */}
              <div className="w-full max-w-md flex flex-col gap-3">
                <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                  <h4 className="text-sm font-bold text-white mb-2 flex items-center gap-2">
                    <Radar className="h-4 w-4 text-sky-400" /> Source Monitor / Kiviyat Değerlendirmesi
                  </h4>
                  <p className="text-xs text-slate-400 mb-3">
                    Kiviyat diyagramı yazılımın kalitesini 5 kritik eksende 0-100 ölçeğinde gösterir.
                    Geniş ve dengeli çokgen yüksek kod kalitesini temsil eder.
                  </p>
                  <div className="flex flex-col gap-2">
                    {axes.map((axis, i) => (
                      <div key={i} className="flex items-center justify-between text-xs py-1 border-b border-slate-800/60">
                        <span className="text-slate-300 font-medium">{axis.axis}</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sky-400 font-bold">{axis.value}%</span>
                          <span className="text-slate-500 font-mono text-[11px]">({axis.raw_value})</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Block Complexity Histogram */}
          {activeTab === 'histogram' && (
            <div className="flex flex-col items-center justify-center py-6 gap-6">
              <div className="w-full max-w-2xl rounded-xl border border-slate-800 bg-slate-950 p-6">
                <h4 className="text-sm font-bold text-white mb-1 flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-emerald-400" /> Radon Blok Karmaşıklık Histogramı (A-F Dağılımı)
                </h4>
                <p className="text-xs text-slate-400 mb-6">
                  Fonksiyon bloklarının McCabe döngüsel karmaşıklık derecelerine göre dağılımı.
                </p>

                <div className="grid grid-cols-6 gap-3 items-end h-48 border-b border-slate-800 pb-3">
                  {[
                    { rank: 'A', label: '1 - 5 (Çok Basit)', color: 'bg-emerald-500' },
                    { rank: 'B', label: '6 - 10 (Basit)', color: 'bg-sky-500' },
                    { rank: 'C', label: '11 - 20 (Orta)', color: 'bg-amber-500' },
                    { rank: 'D', label: '21 - 30 (Karmaşık)', color: 'bg-orange-500' },
                    { rank: 'E', label: '31 - 40 (Yüksek)', color: 'bg-rose-500' },
                    { rank: 'F', label: '41+ (Aşırı)', color: 'bg-purple-600' },
                  ].map((item) => {
                    const count = metrics.complexity_histogram?.[item.rank] || 0;
                    const maxCount = Math.max(...Object.values(metrics.complexity_histogram || { A: 1 }), 1);
                    const heightPct = Math.max((count / maxCount) * 100, count > 0 ? 15 : 4);

                    return (
                      <div key={item.rank} className="flex flex-col items-center gap-2 h-full justify-end">
                        <span className="text-xs font-mono font-bold text-white">{count}</span>
                        <div
                          style={{ height: `${heightPct}%` }}
                          className={`w-full max-w-[48px] rounded-t-lg ${item.color} transition-all duration-500`}
                        />
                        <div className="text-center mt-1">
                          <span className="text-xs font-bold text-white block">{item.rank}</span>
                          <span className="text-[10px] text-slate-500 block">{item.label}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: Halstead Software Science Details */}
          {activeTab === 'halstead' && (
            <div className="flex flex-col gap-4 max-w-3xl mx-auto py-2">
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-5">
                <h4 className="text-sm font-bold text-white mb-2 flex items-center gap-2">
                  <Calculator className="h-4 w-4 text-purple-400" /> Halstead Yazılım Bilimi Hesaplamaları
                </h4>
                <p className="text-xs text-slate-400 mb-4">
                  Maurice Halstead (1977) tarafından tanımlanan yazılım boyutu, algoritmik karmaşıklık ve zihinsel çaba formülleri.
                </p>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
                  <div className="bg-slate-900 rounded-lg p-3 border border-slate-800">
                    <span className="text-[11px] text-slate-400 block">Farklı Operatörler (η1)</span>
                    <span className="text-lg font-bold font-mono text-sky-400">{metrics.halstead?.h1}</span>
                  </div>
                  <div className="bg-slate-900 rounded-lg p-3 border border-slate-800">
                    <span className="text-[11px] text-slate-400 block">Farklı Operandlar (η2)</span>
                    <span className="text-lg font-bold font-mono text-sky-400">{metrics.halstead?.h2}</span>
                  </div>
                  <div className="bg-slate-900 rounded-lg p-3 border border-slate-800">
                    <span className="text-[11px] text-slate-400 block">Toplam Operatörler (N1)</span>
                    <span className="text-lg font-bold font-mono text-purple-400">{metrics.halstead?.N1}</span>
                  </div>
                  <div className="bg-slate-900 rounded-lg p-3 border border-slate-800">
                    <span className="text-[11px] text-slate-400 block">Toplam Operandlar (N2)</span>
                    <span className="text-lg font-bold font-mono text-purple-400">{metrics.halstead?.N2}</span>
                  </div>
                </div>

                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400 text-left">
                      <th className="py-2">Metrik Adı</th>
                      <th className="py-2">Formül</th>
                      <th className="py-2 text-right">Hesaplanan Değer</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono">
                    <tr>
                      <td className="py-2 text-slate-300 font-sans">Program Kelime Dağarcığı (η)</td>
                      <td className="py-2 text-slate-500">η = η1 + η2</td>
                      <td className="py-2 text-right text-white font-bold">{metrics.halstead?.vocabulary}</td>
                    </tr>
                    <tr>
                      <td className="py-2 text-slate-300 font-sans">Program Uzunluğu (N)</td>
                      <td className="py-2 text-slate-500">N = N1 + N2</td>
                      <td className="py-2 text-right text-white font-bold">{metrics.halstead?.length}</td>
                    </tr>
                    <tr>
                      <td className="py-2 text-slate-300 font-sans">Program Hacmi (V)</td>
                      <td className="py-2 text-slate-500">V = N * log2(η)</td>
                      <td className="py-2 text-right text-white font-bold">{metrics.halstead?.volume} bit</td>
                    </tr>
                    <tr>
                      <td className="py-2 text-slate-300 font-sans">Zorluk Derecesi (D)</td>
                      <td className="py-2 text-slate-500">D = (η1 / 2) * (N2 / η2)</td>
                      <td className="py-2 text-right text-amber-400 font-bold">{metrics.halstead?.difficulty}</td>
                    </tr>
                    <tr>
                      <td className="py-2 text-slate-300 font-sans">Gereken Çaba (E)</td>
                      <td className="py-2 text-slate-500">E = D * V</td>
                      <td className="py-2 text-right text-white font-bold">{metrics.halstead?.effort} adım</td>
                    </tr>
                    <tr>
                      <td className="py-2 text-slate-300 font-sans">Programlama Süresi (T)</td>
                      <td className="py-2 text-slate-500">T = E / 18 sn</td>
                      <td className="py-2 text-right text-emerald-400 font-bold">{metrics.halstead?.time} saniye</td>
                    </tr>
                    <tr>
                      <td className="py-2 text-slate-300 font-sans">Tahmini Hata Sayısı (B)</td>
                      <td className="py-2 text-slate-500">B = V / 3000</td>
                      <td className="py-2 text-right text-sky-400 font-bold">{metrics.halstead?.bugs} hata</td>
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
