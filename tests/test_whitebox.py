"""
Beyaz Kutu (White-Box) Testleri
================================

Bu modül, projedeki denetleyici (controller) ve servis katmanlarını HTTP
istemcisi kullanmadan **doğrudan** çağırarak sınar. Yaklaşım, ders dokümanındaki
C# MSTest örneğine (`HomeController.Register` metodunun doğrudan çağrılıp
dönüş değerinin doğrulanması) birebir karşılık gelir; Python tarafında
NUnit/xUnit/JUnit muadili olarak `unittest.TestCase` kullanılmıştır.

Kapsam:
  * WB-01..WB-03  Veri seti denetleyicisi (sayfalama, arama, 404)
  * WB-04..WB-06  Graf denetleyicisi (boş kod, CFG, AST)
  * WB-07..WB-08  Metrik denetleyicisi (boş kod, satır/karmaşıklık metrikleri)
  * WB-09..WB-11  Coverage ve kalite denetleyicileri (kapsam, RL Q-Learning, mutation)
  * WB-12         Toplu test denetleyicisi (4 veri seti, Dateleake denetimi, 404)

Testler çalıştırılırken ağ erişimi veya çalışan bir sunucu gerekmez.
"""

import unittest

from fastapi import HTTPException

from backend.controllers import (
    batch_controller,
    coverage_controller,
    dataset_controller,
    graph_controller,
    metric_controller,
    quality_controller,
)
from backend.models.coverage import CoverageAnalyzeRequest
from backend.models.graph import GraphRequest
from backend.models.test_quality import (
    TestQualityAnalyzeRequest as QualityAnalyzeRequest,
)

# Tüm testlerde kullanılan, davranışı bilinen küçük kod parçaları
SIMPLE_SOURCE = "def add(a, b):\n    return a + b\n"
SIMPLE_TEST = "assert add(1, 2) == 3\n"

IF_ELSE_SOURCE = (
    "def sign(x):\n"
    "    if x > 0:\n"
    "        return 1\n"
    "    else:\n"
    "        return -1\n"
)


class DatasetControllerWhiteBoxTest(unittest.TestCase):
    """WB-01..WB-03: DatasetController birim testleri."""

    def test_wb01_default_pagination(self):
        """WB-01: Varsayılan sayfalama 164 görevi 20'lik dilimlerle döndürmeli."""
        response = dataset_controller.get_humaneval_tasks(
            search=None, page=1, page_size=20
        )

        self.assertEqual(response.total, 164)
        self.assertEqual(response.page, 1)
        self.assertEqual(response.page_size, 20)
        self.assertEqual(response.total_pages, 9)  # ceil(164 / 20)
        self.assertEqual(len(response.items), 20)
        # Özet DTO'su zorunlu alanları taşımalı
        first = response.items[0]
        self.assertTrue(first.task_id.startswith("HumanEval/"))
        self.assertTrue(first.entry_point)

    def test_wb02_search_filter(self):
        """WB-02: Arama parametresi yalnızca eşleşen görevleri getirmeli."""
        response = dataset_controller.get_humaneval_tasks(
            search="has_close_elements", page=1, page_size=10
        )

        self.assertGreaterEqual(response.total, 1)
        self.assertLessEqual(len(response.items), 10)
        self.assertTrue(
            any("has_close_elements" in item.entry_point for item in response.items)
        )

    def test_wb03_unknown_task_raises_404(self):
        """WB-03: Bilinmeyen görev kimliği HTTP 404 üretmeli."""
        with self.assertRaises(HTTPException) as ctx:
            dataset_controller.get_humaneval_task("HumanEval/99999")

        self.assertEqual(ctx.exception.status_code, 404)
        self.assertIn("bulunamadı", str(ctx.exception.detail).lower())

        # Mutlu yol: geçerli kimlik tam kodu döndürmeli
        task = dataset_controller.get_humaneval_task("HumanEval/0")
        self.assertEqual(task.task_id, "HumanEval/0")
        self.assertIn("def ", task.full_code)


class GraphControllerWhiteBoxTest(unittest.TestCase):
    """WB-04..WB-06: GraphController birim testleri."""

    def test_wb04_blank_code_rejected(self):
        """WB-04: Yalnızca boşluk içeren kod HTTP 400 ile reddedilmeli."""
        with self.assertRaises(HTTPException) as ctx:
            graph_controller.generate_graph(
                GraphRequest(code="   \n\t ", graph_type="cfg")
            )

        self.assertEqual(ctx.exception.status_code, 400)

    def test_wb05_cfg_if_else_branches(self):
        """WB-05: If/Else kodu için CFG düğüm, kenar ve McCabe değeri doğru olmalı."""
        graph = graph_controller.generate_graph(
            GraphRequest(code=IF_ELSE_SOURCE, graph_type="cfg")
        )

        self.assertEqual(graph.graph_type, "cfg")
        self.assertEqual(graph.cyclomatic_complexity, 2)
        self.assertEqual(graph.total_nodes, len(graph.nodes))
        self.assertEqual(graph.total_edges, len(graph.edges))

        node_types = {node.node_type for node in graph.nodes}
        self.assertTrue({"entry", "condition", "exit"}.issubset(node_types))

        edge_labels = {edge.label for edge in graph.edges}
        self.assertIn("True", edge_labels)
        self.assertIn("False", edge_labels)

    def test_wb06_ast_contains_assignment(self):
        """WB-06: AST üretimi atama düğümünü ve geçerli meta veriyi içermeli."""
        graph = graph_controller.generate_graph(
            GraphRequest(code="x = 42\ny = x + 1\n", graph_type="ast")
        )

        self.assertEqual(graph.graph_type, "ast")
        self.assertGreater(graph.total_nodes, 0)
        self.assertTrue(any("Assign" in node.label for node in graph.nodes))


class MetricControllerWhiteBoxTest(unittest.TestCase):
    """WB-07..WB-08: MetricController birim testleri."""

    def test_wb07_blank_code_rejected(self):
        """WB-07: Boş kod metrik analizinde HTTP 400 üretmeli."""
        with self.assertRaises(HTTPException) as ctx:
            metric_controller.analyze_metrics(metric_controller.AnalyzeRequest(code=""))

        self.assertEqual(ctx.exception.status_code, 400)

    def test_wb08_line_and_complexity_metrics(self):
        """WB-08: Basit fonksiyonun satır ve karmaşıklık metrikleri tutarlı olmalı."""
        metrics = metric_controller.analyze_metrics(
            metric_controller.AnalyzeRequest(code=SIMPLE_SOURCE)
        )

        self.assertGreaterEqual(metrics.loc, 2)
        self.assertGreaterEqual(metrics.sloc, 2)
        self.assertEqual(metrics.blank, 0)
        self.assertEqual(metrics.cyclomatic_complexity, 1)
        self.assertEqual(metrics.cyclomatic_complexity_rank, "A")
        self.assertEqual(metrics.function_count, 1)
        self.assertGreaterEqual(metrics.maintainability_index, 0.0)
        self.assertLessEqual(metrics.maintainability_index, 100.0)

        # Kiviyat radarı 5 eksen, metrik kartları ise en az 10 adet olmalı
        self.assertEqual(len(metrics.kiviyat_data), 5)
        self.assertGreaterEqual(len(metrics.metric_items), 10)
        self.assertGreaterEqual(metrics.halstead.volume, 0.0)


class CoverageAndQualityWhiteBoxTest(unittest.TestCase):
    """WB-09..WB-10: Coverage ve kalite denetleyicileri birim testleri."""

    def test_wb09_coverage_rate_is_consistent(self):
        """WB-09: Kapsanan/kapsanmayan satır toplamı toplam yürütülebilir satıra eşit olmalı."""
        result = coverage_controller.analyze_coverage(
            CoverageAnalyzeRequest(
                source_code=SIMPLE_SOURCE,
                test_code=SIMPLE_TEST,
                entry_point="add",
                use_rl=False,
                rl_episodes=5,
                include_story5=False,
            )
        )

        self.assertEqual(result.entry_point, "add")
        self.assertGreaterEqual(result.cover_rate, 0.0)
        self.assertLessEqual(result.cover_rate, 100.0)
        self.assertEqual(
            result.covered_count + result.uncovered_count,
            result.total_executable,
        )
        self.assertGreaterEqual(result.total_tests, 1)
        self.assertGreaterEqual(result.user_test_count, 1)
        self.assertFalse(result.rl_enabled)

    def test_wb10_quality_metrics_within_bounds(self):
        """WB-10: Mutation Score ve Compilation Rate 0-100 aralığında raporlanmalı."""
        result = quality_controller.analyze_test_quality(
            QualityAnalyzeRequest(
                source_code=SIMPLE_SOURCE,
                test_code=SIMPLE_TEST,
                entry_point="add",
                use_rl=False,
                rl_episodes=5,
                max_mutants=5,
            )
        )

        self.assertEqual(result.entry_point, "add")
        self.assertGreaterEqual(result.mutation_score, 0.0)
        self.assertLessEqual(result.mutation_score, 100.0)
        self.assertGreaterEqual(result.compilation_rate, 0.0)
        self.assertLessEqual(result.compilation_rate, 100.0)
        self.assertGreaterEqual(result.test_execution_time_ms, 0.0)
        self.assertIsNotNone(result.test_quality)
        self.assertGreaterEqual(result.total_tests, 1)

    def test_wb11_rl_coverage_qlearning_executes(self):
        """WB-11: RL (Tabular Q-Learning) modu aktifken Cover Rate ve bölüm sayısı doğrulanmalı."""
        result = coverage_controller.analyze_coverage(
            CoverageAnalyzeRequest(
                source_code=IF_ELSE_SOURCE,
                test_code="assert sign(5) == 1\n",
                entry_point="sign",
                use_rl=True,
                rl_episodes=10,
                include_story5=False,
            )
        )

        self.assertTrue(result.rl_enabled)
        self.assertGreaterEqual(result.rl_episodes_run, 1)
        self.assertGreaterEqual(result.cover_rate, result.baseline_cover_rate)
        self.assertEqual(
            result.covered_count + result.uncovered_count,
            result.total_executable,
        )
        self.assertGreaterEqual(result.total_tests, 1)


class BatchControllerWhiteBoxTest(unittest.TestCase):
    """WB-12: BatchController birim testleri (Story-6)."""

    def test_wb12_batch_datasets_and_unknown_404(self):
        """WB-12: 4 benchmark veri seti ve Dateleake raporu dönmeli; bilinmeyen set 404 üretmeli."""
        res = batch_controller.list_benchmark_datasets()

        self.assertEqual(len(res.datasets), 4)
        self.assertIsNotNone(res.leakage_check)
        dataset_ids = {d.id for d in res.datasets}
        self.assertEqual(
            dataset_ids,
            {"TestGenEvalLite", "TestGenEval", "HumanEval", "67_Python_Code_Small_DataSet"},
        )

        with self.assertRaises(HTTPException) as ctx:
            batch_controller.list_dataset_tasks("olmayan_veri_seti", limit=5)

        self.assertEqual(ctx.exception.status_code, 404)


if __name__ == "__main__":
    unittest.main()
