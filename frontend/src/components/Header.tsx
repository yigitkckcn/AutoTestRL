import React, { useState, useRef, useEffect } from 'react';
import {
  GitBranch,
  Layers,
  Download,
  BarChart3,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  ChevronDown,
  FileImage,
  FileCode2,
  FileJson,
  Sun,
  Moon,
  ShieldCheck,
  Dna,
  Database,
} from 'lucide-react';
import type { GraphMode } from '../types';
import type { ThemeMode } from '../App';

interface HeaderProps {
  mode: GraphMode;
  onModeChange: (mode: GraphMode) => void;
  onExport: (format: 'png' | 'svg' | 'json') => void;
  activeTaskId?: string | null;
  activeTaskTitle: string;
  isBackendConnected: boolean;
  onOpenMetrics?: () => void;
  maintainabilityRank?: string;
  cyclomaticComplexity?: number;
  onOpenCoverage?: () => void;
  coverRate?: number;
  totalTests?: number;
  onOpenQuality?: () => void;
  mutationScore?: number;
  onOpenBatch?: () => void;
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
  isCodePanelOpen: boolean;
  onToggleCodePanel: () => void;
  theme: ThemeMode;
  onThemeChange: (theme: ThemeMode) => void;
}

const btnBase =
  'active:scale-[0.98] transition-colors duration-150 focus-ring';

export const Header: React.FC<HeaderProps> = ({
  mode,
  onModeChange,
  onExport,
  activeTaskId,
  activeTaskTitle,
  isBackendConnected,
  onOpenMetrics,
  maintainabilityRank,
  cyclomaticComplexity,
  onOpenCoverage,
  coverRate,
  totalTests,
  onOpenQuality,
  mutationScore,
  onOpenBatch,
  isSidebarOpen,
  onToggleSidebar,
  isCodePanelOpen,
  onToggleCodePanel,
  theme,
  onThemeChange,
}) => {
  const [exportOpen, setExportOpen] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!exportOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExportOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [exportOpen]);

  const rankStyle: React.CSSProperties =
    maintainabilityRank === 'A'
      ? {
          backgroundColor: 'var(--sem-good-bg)',
          color: 'var(--sem-good-text)',
          borderColor: 'var(--sem-good-border)',
        }
      : maintainabilityRank === 'B'
      ? {
          backgroundColor: 'var(--sem-warn-bg)',
          color: 'var(--sem-warn-text)',
          borderColor: 'var(--sem-warn-border)',
        }
      : {
          backgroundColor: 'var(--sem-danger-bg)',
          color: 'var(--sem-danger-text)',
          borderColor: 'var(--sem-danger-border)',
        };

  return (
    <header className="h-13 border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] px-3.5 flex items-center justify-between gap-3 shrink-0 select-none z-30">
      {/* Left: Sidebar Toggle, Brand Mark, Breadcrumb */}
      <div className="flex items-center gap-2 min-w-0 overflow-hidden">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label={isSidebarOpen ? 'Sol paneli gizle' : 'Sol paneli göster'}
          title={isSidebarOpen ? 'Sol paneli gizle' : 'Sol paneli göster'}
          className={`flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] shrink-0 ${btnBase}`}
        >
          {isSidebarOpen ? (
            <PanelLeftClose className="h-4 w-4" />
          ) : (
            <PanelLeftOpen className="h-4 w-4" />
          )}
        </button>

        {/* Soft Brand Mark */}
        <div className="flex items-center gap-2 shrink-0">
          <svg
            width="24"
            height="24"
            viewBox="0 0 32 32"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect
              width="32"
              height="32"
              rx="8"
              fill={theme === 'light' ? '#eaf2fa' : '#232b3a'}
            />
            <rect
              x="0.75"
              y="0.75"
              width="30.5"
              height="30.5"
              rx="7.25"
              stroke="var(--accent)"
              strokeOpacity="0.38"
              strokeWidth="1.5"
            />
            <path
              d="M16 9V14.5M16 14.5L10.5 21M16 14.5L21.5 21"
              stroke="var(--accent)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="16" cy="8.5" r="2.5" fill="var(--sem-good)" />
            <circle
              cx="16"
              cy="15"
              r="2.2"
              fill="var(--bg-chrome)"
              stroke="var(--accent)"
              strokeWidth="1.8"
            />
            <circle cx="10.5" cy="21.8" r="2.3" fill="var(--accent)" />
            <circle cx="21.5" cy="21.8" r="2.3" fill="var(--sem-warn)" />
          </svg>
          <span className="text-[13.5px] font-bold tracking-tight text-[var(--text-primary)]">
            AutoTest-RL
          </span>
        </div>

        <span className="text-[var(--border-strong)] hidden xl:inline select-none">/</span>

        {/* Active Task Breadcrumb */}
        <div className="hidden xl:flex items-center gap-2 min-w-0 overflow-hidden">
          {activeTaskId && (
            <span className="font-mono text-[11px] font-medium text-[var(--text-secondary)] bg-[var(--bg-subtle)] border border-[var(--border-subtle)] px-1.5 py-0.5 rounded-md shrink-0 tabular-nums">
              {activeTaskId}
            </span>
          )}
          <span
            className="font-mono text-xs font-medium text-[var(--text-primary)] truncate max-w-[120px] xl:max-w-[170px] 2xl:max-w-[240px]"
            title={activeTaskTitle}
          >
            {activeTaskTitle}
          </span>
          <span
            className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] shrink-0 pl-0.5"
            title={
              isBackendConnected
                ? 'FastAPI analiz sunucusu bağlı'
                : 'Çevrimdışı yerel analiz motoru aktif'
            }
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{
                backgroundColor: isBackendConnected ? 'var(--sem-good)' : 'var(--sem-warn)',
              }}
            />
            <span className="hidden xl:inline text-[11px]">
              {isBackendConnected ? 'API' : 'Yerel'}
            </span>
          </span>
        </div>
      </div>

      {/* Center: Mode Switcher + Metrics Trigger */}
      <div className="flex items-center gap-1.5 shrink-0">
        <div
          className="flex items-center rounded-lg bg-[var(--bg-subtle)] p-0.5 border border-[var(--border-subtle)]"
          role="tablist"
          aria-label="Grafik görünüm modu"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'cfg'}
            onClick={() => onModeChange('cfg')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap ${btnBase} ${
              mode === 'cfg'
                ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] shadow-xs border border-[var(--accent-border)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
            }`}
            title="Kontrol Akış Grafiği (CFG)"
          >
            <GitBranch className="h-3.5 w-3.5" />
            <span>Akış (CFG)</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'ast'}
            onClick={() => onModeChange('ast')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap ${btnBase} ${
              mode === 'ast'
                ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] shadow-xs border border-[var(--accent-border)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
            }`}
            title="Soyut Sözdizim Ağacı (AST)"
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Ağaç (AST)</span>
          </button>
        </div>

        {onOpenMetrics && (
          <button
            type="button"
            onClick={onOpenMetrics}
            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] whitespace-nowrap shadow-2xs ${btnBase}`}
            title="16+ Radon & Halstead yazılım metriğini görüntüle"
          >
            <BarChart3 className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>Metrikler</span>
            {maintainabilityRank && (
              <span
                style={rankStyle}
                className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[10px] font-mono font-semibold border tabular-nums"
              >
                {maintainabilityRank}
                {cyclomaticComplexity !== undefined && (
                  <span className="opacity-80">·V{cyclomaticComplexity}</span>
                )}
              </span>
            )}
          </button>
        )}

        {onOpenCoverage && (
          <button
            type="button"
            onClick={onOpenCoverage}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] whitespace-nowrap shadow-2xs ${btnBase}`}
            title="User Story-3 & Story-4: RL Cover Rate ve Test Sayısı analizi"
          >
            <ShieldCheck className="h-3.5 w-3.5" style={{ color: 'var(--sem-good)' }} />
            <span>RL Coverage</span>
            {coverRate !== undefined && (
              <span
                style={{
                  backgroundColor:
                    coverRate >= 80
                      ? 'var(--sem-good-bg)'
                      : coverRate >= 50
                      ? 'var(--sem-warn-bg)'
                      : 'var(--sem-danger-bg)',
                  color:
                    coverRate >= 80
                      ? 'var(--sem-good-text)'
                      : coverRate >= 50
                      ? 'var(--sem-warn-text)'
                      : 'var(--sem-danger-text)',
                  borderColor:
                    coverRate >= 80
                      ? 'var(--sem-good-border)'
                      : coverRate >= 50
                      ? 'var(--sem-warn-border)'
                      : 'var(--sem-danger-border)',
                }}
                className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[10px] font-mono font-semibold border tabular-nums"
              >
                %{Math.round(coverRate)}
                {totalTests !== undefined && (
                  <span className="opacity-80">·{totalTests}T</span>
                )}
              </span>
            )}
          </button>
        )}

        {onOpenQuality && (
          <button
            type="button"
            onClick={onOpenQuality}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] whitespace-nowrap shadow-2xs ${btnBase}`}
            title="User Story-5: Mutation Score, Test Execution Time ve Compilation Rate"
          >
            <Dna className="h-3.5 w-3.5" style={{ color: 'var(--sem-loop)' }} />
            <span>
              Mutasyon<span className="hidden 2xl:inline"> &amp; Süre</span>
            </span>
            {mutationScore !== undefined && (
              <span
                style={{
                  backgroundColor:
                    mutationScore >= 80
                      ? 'var(--sem-good-bg)'
                      : mutationScore >= 50
                      ? 'var(--sem-warn-bg)'
                      : 'var(--sem-danger-bg)',
                  color:
                    mutationScore >= 80
                      ? 'var(--sem-good-text)'
                      : mutationScore >= 50
                      ? 'var(--sem-warn-text)'
                      : 'var(--sem-danger-text)',
                  borderColor:
                    mutationScore >= 80
                      ? 'var(--sem-good-border)'
                      : mutationScore >= 50
                      ? 'var(--sem-warn-border)'
                      : 'var(--sem-danger-border)',
                }}
                className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-mono font-semibold border tabular-nums"
              >
                %{Math.round(mutationScore)}
              </span>
            )}
          </button>
        )}

        {onOpenBatch && (
          <button
            type="button"
            onClick={onOpenBatch}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] whitespace-nowrap shadow-2xs ${btnBase}`}
            title="User Story-6: Toplu Test Modülü (4 Veri Seti & Dateleake Protokolü)"
          >
            <Database className="h-3.5 w-3.5" style={{ color: 'var(--sem-warn)' }} />
            <span>Toplu Test</span>
          </button>
        )}
      </div>

      {/* Right: Soft Light / Dark Switcher + Export Dropdown + Code Panel Toggle */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Dual Mode Switcher: Açık (Light) / Koyu (Dark) */}
        <div
          role="group"
          aria-label="Tema seçimi"
          className="flex items-center rounded-lg bg-[var(--bg-subtle)] p-0.5 border border-[var(--border-subtle)]"
        >
          <button
            type="button"
            aria-pressed={theme === 'light'}
            onClick={() => onThemeChange('light')}
            className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap ${btnBase} ${
              theme === 'light'
                ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] shadow-xs border border-[var(--accent-border)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
            }`}
            title="Açık tema (Soft Light)"
          >
            <Sun className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Açık</span>
          </button>
          <button
            type="button"
            aria-pressed={theme === 'dark'}
            onClick={() => onThemeChange('dark')}
            className={`flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium whitespace-nowrap ${btnBase} ${
              theme === 'dark'
                ? 'bg-[var(--bg-surface)] text-[var(--accent-text)] shadow-xs border border-[var(--accent-border)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
            }`}
            title="Koyu tema (Soft Dark)"
          >
            <Moon className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Koyu</span>
          </button>
        </div>

        {/* Export Dropdown */}
        <div className="relative" ref={exportRef}>
          <button
            type="button"
            onClick={() => setExportOpen((v) => !v)}
            aria-expanded={exportOpen}
            aria-haspopup="menu"
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] whitespace-nowrap shadow-2xs ${btnBase}`}
          >
            <Download className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span className="hidden md:inline">Dışa Aktar</span>
            <ChevronDown
              className={`h-3 w-3 text-[var(--text-muted)] transition-transform duration-150 ${
                exportOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {exportOpen && (
            <div
              role="menu"
              style={{ boxShadow: 'var(--shadow-floating)' }}
              className="dropdown-enter absolute right-0 mt-1.5 w-48 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 z-50"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExportOpen(false);
                  onExport('png');
                }}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-hover)] ${btnBase}`}
              >
                <FileImage className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                <div>
                  <div className="font-medium">PNG Görsel</div>
                  <div className="text-[10px] text-[var(--text-muted)]">Yüksek çözünürlüklü (2x)</div>
                </div>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExportOpen(false);
                  onExport('svg');
                }}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-hover)] ${btnBase}`}
              >
                <FileCode2 className="h-3.5 w-3.5 text-[var(--sem-good)] shrink-0" />
                <div>
                  <div className="font-medium">SVG Vektör</div>
                  <div className="text-[10px] text-[var(--text-muted)]">Ölçeklenebilir çizim</div>
                </div>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setExportOpen(false);
                  onExport('json');
                }}
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-xs text-[var(--text-primary)] hover:bg-[var(--bg-hover)] ${btnBase}`}
              >
                <FileJson className="h-3.5 w-3.5 text-[var(--sem-warn)] shrink-0" />
                <div>
                  <div className="font-medium">JSON Veri</div>
                  <div className="text-[10px] text-[var(--text-muted)]">Düğüm, kenar ve metrik</div>
                </div>
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleCodePanel}
          aria-label={isCodePanelOpen ? 'Kod panelini gizle' : 'Kod panelini göster'}
          title={isCodePanelOpen ? 'Kod panelini gizle' : 'Kod panelini göster'}
          className={`flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] shrink-0 ${btnBase}`}
        >
          {isCodePanelOpen ? (
            <PanelRightClose className="h-4 w-4" />
          ) : (
            <PanelRightOpen className="h-4 w-4" />
          )}
        </button>
      </div>
    </header>
  );
};
