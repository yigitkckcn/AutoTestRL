import React from 'react';
import {
  Network,
  GitBranch,
  Layers,
  ArrowDownUp,
  ArrowLeftRight,
  Maximize2,
  RotateCcw,
  Download,
  Activity,
  FileCode2,
  Server,
  WifiOff,
  BarChart3,
} from 'lucide-react';
import type { GraphMode, LayoutDirection, GraphMetrics } from '../types';

interface HeaderProps {
  mode: GraphMode;
  onModeChange: (mode: GraphMode) => void;
  direction: LayoutDirection;
  onDirectionChange: (dir: LayoutDirection) => void;
  onFitView: () => void;
  onResetView: () => void;
  onExport: (format: 'png' | 'svg' | 'json') => void;
  metrics: GraphMetrics;
  activeTaskName: string;
  isBackendConnected: boolean;
  onOpenMetrics?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  mode,
  onModeChange,
  direction,
  onDirectionChange,
  onFitView,
  onResetView,
  onExport,
  metrics,
  activeTaskName,
  isBackendConnected,
  onOpenMetrics,
}) => {
  return (
    <header className="h-16 border-b border-slate-800 bg-slate-950/80 backdrop-blur-md px-4 flex items-center justify-between shrink-0 select-none z-20">
      {/* Left section: Title & Story Badge */}
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-sky-500 to-emerald-500 p-0.5 shadow-lg shadow-indigo-500/20">
          <div className="flex h-full w-full items-center justify-center rounded-[10px] bg-slate-950">
            <Network className="h-5 w-5 text-sky-400" />
          </div>
        </div>

        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-bold tracking-tight text-white flex items-center gap-1.5">
              AutoTest-RL
              <span className="text-slate-400 font-normal">|</span>
              <span className="text-slate-300 font-medium">HumanEval Graph & Test Analiz</span>
            </h1>
            <span className="rounded-full bg-indigo-500/10 px-2 py-0.5 text-[10px] font-semibold text-indigo-400 border border-indigo-500/30">
              Story 1: Code Graph (AST & CFG)
            </span>
            {onOpenMetrics && (
              <button
                onClick={onOpenMetrics}
                className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-[10px] font-bold shadow-sm shadow-emerald-500/30 transition-all border border-emerald-400/40 cursor-pointer"
                title="User Story 2: Radon, Halstead, Kiviyat ve 16+ Kod Metrikleri"
              >
                <BarChart3 className="h-3 w-3" />
                Story 2: Kod Metrikleri (16+)
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-400">
            <span className="flex items-center gap-1 text-slate-300">
              <FileCode2 className="h-3 w-3 text-sky-400" />
              Aktif: <strong className="text-white font-mono">{activeTaskName}</strong>
            </span>
            <span className="text-slate-600">•</span>
            <span
              className={`flex items-center gap-1 text-[10px] ${
                isBackendConnected ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {isBackendConnected ? (
                <>
                  <Server className="h-3 w-3" />
                  API Bağlantısı Aktif
                </>
              ) : (
                <>
                  <WifiOff className="h-3 w-3" />
                  Yerel Motor (Offline)
                </>
              )}
            </span>
          </div>
        </div>
      </div>

      {/* Middle section: Graph Mode & Quick Metrics */}
      <div className="flex items-center gap-3">
        {/* Mode Selector */}
        <div className="flex items-center rounded-lg bg-slate-900 p-0.5 border border-slate-800">
          <button
            onClick={() => onModeChange('cfg')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
              mode === 'cfg'
                ? 'bg-gradient-to-r from-sky-600 to-indigo-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Kontrol Akış Grafiği (Control Flow Graph)"
          >
            <GitBranch className="h-3.5 w-3.5" />
            CFG (Kontrol Akışı)
          </button>
          <button
            onClick={() => onModeChange('ast')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
              mode === 'ast'
                ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Soyut Sözdizim Ağacı (Abstract Syntax Tree)"
          >
            <Layers className="h-3.5 w-3.5" />
            AST (Sözdizim Ağacı)
          </button>
        </div>

        {/* Quick Metrics Pills */}
        <div className="hidden lg:flex items-center gap-2 bg-slate-900/90 px-3 py-1.5 rounded-lg border border-slate-800">
          <div className="flex items-center gap-1.5 text-xs font-mono">
            <Activity className="h-3.5 w-3.5 text-amber-400" />
            <span className="text-slate-400">V(G):</span>
            <span
              className={`font-bold px-1.5 py-0.2 rounded text-[11px] ${
                metrics.cyclomaticComplexity <= 3
                  ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-500/30'
                  : metrics.cyclomaticComplexity <= 6
                  ? 'bg-amber-950/70 text-amber-300 border border-amber-500/30'
                  : 'bg-rose-950/70 text-rose-300 border border-rose-500/30'
              }`}
            >
              {metrics.cyclomaticComplexity}
            </span>
          </div>

          <div className="h-3 w-px bg-slate-800" />

          <div className="text-xs font-mono text-slate-400 flex items-center gap-1">
            <span>Düğüm (N):</span>
            <span className="font-bold text-sky-400">{metrics.nodesCount}</span>
          </div>

          <div className="h-3 w-px bg-slate-800" />

          <div className="text-xs font-mono text-slate-400 flex items-center gap-1">
            <span>Kenar (E):</span>
            <span className="font-bold text-indigo-400">{metrics.edgesCount}</span>
          </div>
        </div>
      </div>

      {/* Right section: Layout Controls & Export */}
      <div className="flex items-center gap-2">
        {/* Layout direction toggle */}
        <div className="flex items-center rounded-lg bg-slate-900 p-0.5 border border-slate-800">
          <button
            onClick={() => onDirectionChange('TB')}
            className={`p-1.5 rounded-md text-xs transition-colors ${
              direction === 'TB'
                ? 'bg-slate-800 text-sky-400 shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Yukarıdan Aşağıya Yerleşim (Top to Bottom)"
          >
            <ArrowDownUp className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => onDirectionChange('LR')}
            className={`p-1.5 rounded-md text-xs transition-colors ${
              direction === 'LR'
                ? 'bg-slate-800 text-sky-400 shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Soldan Sağa Yerleşim (Left to Right)"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* View Controls */}
        <button
          onClick={onFitView}
          className="p-1.5 rounded-lg bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800 transition-colors"
          title="Ekrana Sığdır (Fit View)"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>

        <button
          onClick={onResetView}
          className="p-1.5 rounded-lg bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800 transition-colors"
          title="Görünümü Sıfırla / Merkeze Al"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>

        {/* Export dropdown / buttons */}
        <div className="flex items-center rounded-lg bg-slate-900 border border-slate-800 p-0.5">
          <button
            onClick={() => onExport('png')}
            className="flex items-center gap-1 px-2.5 py-1 text-xs text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors"
            title="PNG Görseli Olarak Dışa Aktar"
          >
            <Download className="h-3 w-3 text-sky-400" />
            PNG
          </button>
          <button
            onClick={() => onExport('svg')}
            className="flex items-center gap-1 px-2.5 py-1 text-xs text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors"
            title="SVG Vektör Olarak Dışa Aktar"
          >
            SVG
          </button>
          <button
            onClick={() => onExport('json')}
            className="flex items-center gap-1 px-2.5 py-1 text-xs text-slate-300 hover:text-white hover:bg-slate-800 rounded transition-colors"
            title="Graph JSON Verisi İndir"
          >
            JSON
          </button>
        </div>
      </div>
    </header>
  );
};
