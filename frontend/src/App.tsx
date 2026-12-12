import React, { useState, useEffect, useCallback, useRef } from 'react';
import { ReactFlowProvider, useReactFlow, type Node } from '@xyflow/react';
import type {
  Task,
  GraphMode,
  LayoutDirection,
  GraphData,
  ToastMessage,
  GraphNodeData,
  CodeMetricsResponse,
  CoverageAnalysisResponse,
} from './types';
import {
  getTasks,
  checkBackendHealth,
  analyzeCode,
  fetchCodeMetrics,
  analyzeCoverageRL,
} from './services/api';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { Canvas } from './components/Canvas';
import { CodePanel } from './components/CodePanel';
import { InspectorPanel } from './components/InspectorPanel';
import { MetricsModal } from './components/MetricsModal';
import { CoverageModal, type CoverageModalTab } from './components/CoverageModal';
import { BatchTestModal } from './components/BatchTestModal';
import { Toast } from './components/Toast';
import { exportAsPng, exportAsSvg, exportAsJson } from './utils/exportUtils';

export type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'autotest-rl-theme';

const DEFAULT_CUSTOM_CODE = `def has_close_elements(numbers: list, threshold: float) -> bool:
    for idx, elem in enumerate(numbers):
        for idx2, elem2 in enumerate(numbers):
            if idx != idx2:
                distance = abs(elem - elem2)
                if distance < threshold:
                    return True
    return False`;

function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Storage unavailable
  }
  return 'light';
}

const AppContent: React.FC = () => {
  const { fitView, setViewport } = useReactFlow();

  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [isCustomMode, setIsCustomMode] = useState(false);
  const [customCode, setCustomCode] = useState(DEFAULT_CUSTOM_CODE);
  const [graphMode, setGraphMode] = useState<GraphMode>('cfg');
  const [direction, setDirection] = useState<LayoutDirection>('TB');

  const [graphData, setGraphData] = useState<GraphData>({
    nodes: [],
    edges: [],
    metrics: {
      cyclomaticComplexity: 1,
      nodesCount: 0,
      edgesCount: 0,
      loc: 0,
      sloc: 0,
      decisionCount: 0,
      loopCount: 0,
      functionCount: 1,
    },
  });

  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isBackendConnected, setIsBackendConnected] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isCodePanelOpen, setIsCodePanelOpen] = useState(true);

  const [isMetricsModalOpen, setIsMetricsModalOpen] = useState(false);
  const [codeMetrics, setCodeMetrics] = useState<CodeMetricsResponse | null>(null);

  // User Story-3, Story-4 & Story-5: RL Cover Rate, Test Sayısı & Kalite State
  const [isCoverageModalOpen, setIsCoverageModalOpen] = useState(false);
  const [coverageInitialTab, setCoverageInitialTab] = useState<CoverageModalTab>('coverage');
  const [coverageResult, setCoverageResult] = useState<CoverageAnalysisResponse | null>(null);
  const [isCoverageLoading, setIsCoverageLoading] = useState(false);
  const [coverageError, setCoverageError] = useState<string | null>(null);
  const coverageReqRef = useRef(0);

  // User Story-6: Toplu Test Modülü State
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);

  // Apply theme attribute to root html element and persist
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Storage unavailable
    }
  }, [theme]);

  const addToast = useCallback(
    (title: string, description?: string, type: ToastMessage['type'] = 'info') => {
      const id = `${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      setToasts((prev) => [...prev, { id, title, description, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3500);
    },
    []
  );

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  useEffect(() => {
    async function init() {
      const healthy = await checkBackendHealth();
      setIsBackendConnected(healthy);

      const loadedTasks = await getTasks();
      setTasks(loadedTasks);
      if (loadedTasks.length > 0) {
        setActiveTask(loadedTasks[0]);
      }
    }
    void init();
  }, []);
  const customCodeRef = useRef(customCode);
  useEffect(() => {
    customCodeRef.current = customCode;
  }, [customCode]);
  const requestIdRef = useRef(0);

  const runAnalysis = useCallback(
    async (codeToAnalyze: string, mode: GraphMode, dir: LayoutDirection): Promise<boolean> => {
      const reqId = ++requestIdRef.current;
      setIsAnalyzing(true);
      setErrorMessage(null);
      try {
        const result = await analyzeCode(codeToAnalyze, mode, dir);
        if (reqId !== requestIdRef.current) return false;
        setGraphData(result);
        setSelectedNode(null);

        fetchCodeMetrics(codeToAnalyze)
          .then((m) => {
            if (reqId === requestIdRef.current) {
              setCodeMetrics(m);
            }
          })
          .catch(() => {});
        return true;
      } catch (err: unknown) {
        if (reqId !== requestIdRef.current) return false;
        const msg = err instanceof Error ? err.message : 'Grafik analizi sırasında hata oluştu.';
        setErrorMessage(msg);
        addToast('Analiz Hatası', msg, 'error');
        return false;
      } finally {
        if (reqId === requestIdRef.current) {
          setIsAnalyzing(false);
        }
      }
    },
    [addToast]
  );

  useEffect(() => {
    if (!isCustomMode && !activeTask) return;
    const code = isCustomMode
      ? customCodeRef.current
      : activeTask?.full_code || activeTask?.canonical_solution || DEFAULT_CUSTOM_CODE;
    void runAnalysis(code, graphMode, direction);
  }, [activeTask, isCustomMode, graphMode, direction, runAnalysis]);

  const handleSelectTask = useCallback((task: Task) => {
    setActiveTask(task);
    setIsCustomMode(false);
    setSelectedNode(null);
    setCoverageResult(null);
  }, []);

  const runCoverageAnalysis = useCallback(
    async (params: {
      source_code: string;
      test_code: string;
      entry_point?: string;
      use_rl: boolean;
      rl_episodes: number;
    }) => {
      const reqId = ++coverageReqRef.current;
      setIsCoverageLoading(true);
      setCoverageError(null);
      try {
        const data = await analyzeCoverageRL(params);
        if (reqId !== coverageReqRef.current) return;
        setCoverageResult(data);
      } catch (err: unknown) {
        if (reqId !== coverageReqRef.current) return;
        const msg =
          err instanceof Error ? err.message : 'RL Cover Rate analizi sırasında hata oluştu.';
        setCoverageError(msg);
        addToast('Coverage Hatası', msg, 'error');
      } finally {
        if (reqId === coverageReqRef.current) {
          setIsCoverageLoading(false);
        }
      }
    },
    [addToast]
  );

  const openAnalysisModal = useCallback(
    (tab: CoverageModalTab) => {
      setCoverageInitialTab(tab);
      setIsCoverageModalOpen(true);
      if (!coverageResult && !isCoverageLoading) {
        const src = isCustomMode
          ? customCodeRef.current
          : activeTask?.full_code || DEFAULT_CUSTOM_CODE;
        const tst = isCustomMode ? '' : activeTask?.test || '';
        const ep = isCustomMode ? undefined : activeTask?.entry_point;
        void runCoverageAnalysis({
          source_code: src,
          test_code: tst,
          entry_point: ep,
          use_rl: true,
          rl_episodes: 25,
        });
      }
    },
    [coverageResult, isCoverageLoading, isCustomMode, activeTask, runCoverageAnalysis]
  );

  const handleOpenCoverage = useCallback(() => openAnalysisModal('coverage'), [openAnalysisModal]);
  const handleOpenQuality = useCallback(() => openAnalysisModal('quality'), [openAnalysisModal]);

  const handleAnalyzeCustom = useCallback(async () => {
    const ok = await runAnalysis(customCodeRef.current, graphMode, direction);
    if (ok) {
      addToast('Özel Kod Analiz Edildi', 'Grafik ve metrikler güncellendi', 'success');
    }
  }, [runAnalysis, graphMode, direction, addToast]);

  const handleFitView = useCallback(() => {
    void fitView({ padding: 0.14, maxZoom: 1.15, duration: 350 });
  }, [fitView]);

  const handleResetView = useCallback(() => {
    void setViewport({ x: 0, y: 0, zoom: 1 }, { duration: 350 });
  }, [setViewport]);

  const handleCloseInspector = useCallback(() => setSelectedNode(null), []);
  const handleCloseMetrics = useCallback(() => setIsMetricsModalOpen(false), []);
  const handleCloseCoverage = useCallback(() => setIsCoverageModalOpen(false), []);
  const handleCloseBatch = useCallback(() => setIsBatchModalOpen(false), []);

  const handleExport = async (format: 'png' | 'svg' | 'json') => {
    const taskName = isCustomMode ? 'custom_code' : activeTask?.entry_point || 'graph';
    const filename = `${taskName}_${graphMode}`;

    if (format === 'json') {
      exportAsJson(graphData, filename);
      addToast('Dışa Aktarıldı', `${filename}.json indirildi`, 'success');
    } else if (format === 'png') {
      addToast('PNG Hazırlanıyor', 'Görsel işleniyor', 'info');
      const success = await exportAsPng(filename);
      if (success) {
        addToast('Dışa Aktarıldı', `${filename}.png kaydedildi`, 'success');
      } else {
        addToast('Hata', 'PNG dışa aktarımı başarısız oldu', 'error');
      }
    } else if (format === 'svg') {
      addToast('SVG Hazırlanıyor', 'Vektör işleniyor', 'info');
      const success = await exportAsSvg(filename);
      if (success) {
        addToast('Dışa Aktarıldı', `${filename}.svg kaydedildi`, 'success');
      } else {
        addToast('Hata', 'SVG dışa aktarımı başarısız oldu', 'error');
      }
    }
  };

  const handleSelectNodeById = (nodeId: string) => {
    const target = graphData.nodes.find((n) => n.id === nodeId);
    if (target) {
      setSelectedNode(target as unknown as Node);
    }
  };

  const activeTaskId = isCustomMode ? null : activeTask?.task_id || null;
  const activeTaskTitle = isCustomMode
    ? 'Özel Python Betiği'
    : activeTask?.entry_point || 'Yükleniyor...';
  const activeTaskFullTitle = isCustomMode
    ? 'Özel Python Betiği'
    : activeTask
    ? `${activeTask.entry_point} (${activeTask.task_id})`
    : 'Bilinmiyor';

  const selectedNodeData = selectedNode?.data as GraphNodeData | null;

  return (
    <div className="flex flex-col h-dvh w-screen overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <Header
        mode={graphMode}
        onModeChange={setGraphMode}
        onExport={handleExport}
        activeTaskId={activeTaskId}
        activeTaskTitle={activeTaskTitle}
        isBackendConnected={isBackendConnected}
        onOpenMetrics={() => setIsMetricsModalOpen(true)}
        maintainabilityRank={codeMetrics?.maintainability_rank}
        cyclomaticComplexity={codeMetrics?.cyclomatic_complexity}
        onOpenCoverage={handleOpenCoverage}
        coverRate={coverageResult?.cover_rate}
        totalTests={coverageResult?.total_tests}
        onOpenQuality={handleOpenQuality}
        mutationScore={coverageResult?.mutation_score}
        onOpenBatch={() => setIsBatchModalOpen(true)}
        isSidebarOpen={isSidebarOpen}
        onToggleSidebar={() => setIsSidebarOpen((v) => !v)}
        isCodePanelOpen={isCodePanelOpen}
        onToggleCodePanel={() => setIsCodePanelOpen((v) => !v)}
        theme={theme}
        onThemeChange={setTheme}
      />

      <div className="flex-1 flex overflow-hidden relative min-h-0">
        {isSidebarOpen && (
          <Sidebar
            tasks={tasks}
            activeTask={activeTask}
            onSelectTask={handleSelectTask}
            customCode={customCode}
            onCustomCodeChange={setCustomCode}
            onAnalyzeCustomCode={handleAnalyzeCustom}
            isCustomMode={isCustomMode}
            onModeSwitch={(custom) => {
              setIsCustomMode(custom);
              setSelectedNode(null);
            }}
            isAnalyzing={isAnalyzing}
            errorMessage={errorMessage}
          />
        )}

        <main className="flex-1 h-full relative overflow-hidden min-w-0">
          <Canvas
            graphData={graphData}
            onSelectNode={setSelectedNode}
            selectedNodeId={selectedNode?.id}
            direction={direction}
            onDirectionChange={setDirection}
            onFitView={handleFitView}
            onResetView={handleResetView}
            metrics={graphData.metrics}
            isAnalyzing={isAnalyzing}
            theme={theme}
          />

          <InspectorPanel
            selectedNodeId={selectedNode?.id || null}
            graphData={graphData}
            onSelectNodeById={handleSelectNodeById}
            onClose={handleCloseInspector}
          />
        </main>

        {isCodePanelOpen && (
          <CodePanel
            task={activeTask}
            customCode={customCode}
            isCustomMode={isCustomMode}
            selectedNodeData={selectedNodeData}
            onCopyNotice={() => addToast('Kopyalandı', 'Kod panoya kopyalandı', 'success')}
          />
        )}
      </div>

      <MetricsModal
        isOpen={isMetricsModalOpen}
        onClose={handleCloseMetrics}
        metrics={codeMetrics}
        taskTitle={activeTaskFullTitle}
      />

      <CoverageModal
        key={isCustomMode ? 'custom' : activeTask?.task_id || 'default'}
        isOpen={isCoverageModalOpen}
        activeTab={coverageInitialTab}
        onTabChange={setCoverageInitialTab}
        onClose={handleCloseCoverage}
        defaultSourceCode={
          isCustomMode ? customCode : activeTask?.full_code || DEFAULT_CUSTOM_CODE
        }
        defaultTestCode={isCustomMode ? '' : activeTask?.test || ''}
        defaultEntryPoint={isCustomMode ? undefined : activeTask?.entry_point}
        taskTitle={activeTaskFullTitle}
        result={coverageResult}
        isLoading={isCoverageLoading}
        error={coverageError}
        onRunAnalysis={runCoverageAnalysis}
        onNotify={addToast}
      />

      <BatchTestModal
        isOpen={isBatchModalOpen}
        onClose={handleCloseBatch}
        onNotify={addToast}
      />

      <Toast toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};

export function App() {
  return (
    <ReactFlowProvider>
      <AppContent />
    </ReactFlowProvider>
  );
}

export default App;
