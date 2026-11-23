import React, { useState, useEffect, useCallback } from 'react';
import { ReactFlowProvider, useReactFlow, type Node } from '@xyflow/react';
import type { Task, GraphMode, LayoutDirection, GraphData, ToastMessage, GraphNodeData, CodeMetricsResponse } from './types';
import { getTasks, checkBackendHealth, analyzeCode, fetchCodeMetrics } from './services/api';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { Canvas } from './components/Canvas';
import { CodePanel } from './components/CodePanel';
import { InspectorPanel } from './components/InspectorPanel';
import { MetricsModal } from './components/MetricsModal';
import { Toast } from './components/Toast';
import { exportAsPng, exportAsSvg, exportAsJson } from './utils/exportUtils';

const DEFAULT_CUSTOM_CODE = `def has_close_elements(numbers: list, threshold: float) -> bool:
    for idx, elem in enumerate(numbers):
        for idx2, elem2 in enumerate(numbers):
            if idx != idx2:
                distance = abs(elem - elem2)
                if distance < threshold:
                    return True
    return False`;

const AppContent: React.FC = () => {
  const { fitView, setViewport } = useReactFlow();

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

  // User Story-2: Metrik Modalı State
  const [isMetricsModalOpen, setIsMetricsModalOpen] = useState(false);
  const [codeMetrics, setCodeMetrics] = useState<CodeMetricsResponse | null>(null);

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

  // Check health and load tasks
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
    init();
  }, []);

  // Update graph when code, mode, or direction changes
  const runAnalysis = useCallback(
    async (codeToAnalyze: string, mode: GraphMode, dir: LayoutDirection) => {
      setIsAnalyzing(true);
      setErrorMessage(null);
      try {
        const result = await analyzeCode(codeToAnalyze, mode, dir);
        setGraphData(result);
        setSelectedNode(null);

        // User Story-2: Metrikleri arka planda güncelle
        fetchCodeMetrics(codeToAnalyze)
          .then((m) => setCodeMetrics(m))
          .catch(() => {});
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Grafik analizi sırasında hata oluştu.';
        setErrorMessage(msg);
        addToast('Analiz Hatası', msg, 'error');
      } finally {
        setIsAnalyzing(false);
      }
    },
    [addToast]
  );

  // Trigger analysis whenever task, custom code, mode, or direction changes
  useEffect(() => {
    const code = isCustomMode
      ? customCode
      : activeTask?.canonical_solution || activeTask?.full_code || DEFAULT_CUSTOM_CODE;
    runAnalysis(code, graphMode, direction);
  }, [activeTask, isCustomMode, graphMode, direction, runAnalysis]);

  const handleSelectTask = (task: Task) => {
    setActiveTask(task);
    setIsCustomMode(false);
    setSelectedNode(null);
    addToast('Görev Seçildi', `${task.entry_point} (${task.task_id})`, 'info');
  };

  const handleAnalyzeCustom = () => {
    runAnalysis(customCode, graphMode, direction);
    addToast('Özel Kod Analiz Edildi', 'Grafik güncellendi', 'success');
  };

  const handleFitView = () => {
    fitView({ padding: 0.2, duration: 400 });
  };

  const handleResetView = () => {
    setViewport({ x: 0, y: 0, zoom: 1 }, { duration: 400 });
  };

  const handleExport = async (format: 'png' | 'svg' | 'json') => {
    const taskName = isCustomMode ? 'custom_code' : activeTask?.entry_point || 'graph';
    const filename = `${taskName}_${graphMode}`;

    if (format === 'json') {
      exportAsJson(graphData, filename);
      addToast('Dışa Aktarıldı', `${filename}.json indirildi`, 'success');
    } else if (format === 'png') {
      addToast('PNG Hazırlanıyor...', 'Görsel işleniyor', 'info');
      const success = await exportAsPng(filename);
      if (success) {
        addToast('Dışa Aktarıldı', `${filename}.png başarıyla kaydedildi`, 'success');
      } else {
        addToast('Hata', 'PNG dışa aktarımı başarısız oldu', 'error');
      }
    } else if (format === 'svg') {
      addToast('SVG Hazırlanıyor...', 'Vektör işleniyor', 'info');
      const success = await exportAsSvg(filename);
      if (success) {
        addToast('Dışa Aktarıldı', `${filename}.svg başarıyla kaydedildi`, 'success');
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

  const activeTaskName = isCustomMode
    ? 'Özel Python Betiği'
    : activeTask
    ? `${activeTask.entry_point} (${activeTask.task_id})`
    : 'Bilinmiyor';

  const selectedNodeData = selectedNode?.data as GraphNodeData | null;

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-slate-950 text-slate-100">
      {/* Top Header */}
      <Header
        mode={graphMode}
        onModeChange={(newMode) => {
          setGraphMode(newMode);
          addToast(
            'Mod Değiştirildi',
            newMode === 'cfg'
              ? 'Kontrol Akış Grafiği (CFG) aktif'
              : 'Soyut Sözdizim Ağacı (AST) aktif',
            'info'
          );
        }}
        direction={direction}
        onDirectionChange={(newDir) => {
          setDirection(newDir);
          addToast(
            'Yerleşim Yönü',
            newDir === 'TB' ? 'Yukarıdan Aşağıya (TB)' : 'Soldan Sağa (LR)',
            'info'
          );
        }}
        onFitView={handleFitView}
        onResetView={handleResetView}
        onExport={handleExport}
        metrics={graphData.metrics}
        activeTaskName={activeTaskName}
        isBackendConnected={isBackendConnected}
        onOpenMetrics={() => setIsMetricsModalOpen(true)}
      />

      {/* Main Workspace Split */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Left Sidebar */}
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

        {/* Center: Graph Canvas */}
        <main className="flex-1 h-full relative overflow-hidden bg-slate-950">
          <Canvas
            graphData={graphData}
            onSelectNode={setSelectedNode}
            selectedNodeId={selectedNode?.id}
          />

          {/* Node Inspector Floating Panel */}
          <InspectorPanel
            selectedNodeId={selectedNode?.id || null}
            graphData={graphData}
            onSelectNodeById={handleSelectNodeById}
            onClose={() => setSelectedNode(null)}
          />
        </main>

        {/* Right: Code Viewer Panel */}
        <CodePanel
          task={activeTask}
          customCode={customCode}
          isCustomMode={isCustomMode}
          selectedNodeData={selectedNodeData}
          onCopyNotice={() => addToast('Kopyalandı', 'Kod panoya kopyalandı', 'success')}
        />
      </div>

      {/* User Story-2: Metrik & Kalite Modalı */}
      <MetricsModal
        isOpen={isMetricsModalOpen}
        onClose={() => setIsMetricsModalOpen(false)}
        metrics={codeMetrics}
        taskTitle={activeTaskName}
      />

      {/* Toast Notification Layer */}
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
