"""
White-Box Test Paketi (xUnit / NUnit / JUnit muadili)
=====================================================

Notlandırma belgesindeki "White Box – En az 3 Adet ... NUnit, XUnit, Junit
(3 Adet Test Case Oluşturulması)" maddesi için hazırlanmıştır.

Belgedeki C# MSTest örneğinde olduğu gibi testler HTTP katmanını atlayıp
denetleyicileri (controller) ve servisleri **doğrudan** çağırır; böylece
uygulamanın iç yapısı (white-box) bilinerek doğrulanır.

Bu dosya Python'un standart xUnit-tarzı çatısı olan `unittest` ile yazılmıştır.
Pytest bu sınıfları otomatik olarak keşfeder; ayrıca şu komutla da çalışır:

    python -m unittest tests.test_whitebox -v

Test Case Listesi (her biri en az 1 bağımsız senaryo):
    1. WB-01  Metrik Denetleyicisi  : WB.MetricController.AnalyzeMetrics
    2. WB-02  Veri Seti Denetleyicisi: WB.DatasetController.ListTasks
    3. WB-03  Kapsama Denetleyicisi : WB.CoverageController.Analyze (RL)
    4. WB-04  Graf Stratejisi       : WB.GraphFactory.CreateGenerator
    5. WB-05  Mutasyon Servisi      : WB.MutationService.MutationScore
    6. WB-06  Repository Singleton  : WB.HumanEvalRepository.Instance
    7. WB-07  RL Ajanı              : WB.RLAgent.LearnCoverage

Her test `self.assert*` (JUnit assertEquals/assertTrue karşılığı) kullanır.
"""
import unittest

from backend.controllers.dataset_controller import get_humaneval_tasks, get_humaneval_task
from backend.controllers.coverage_controller import analyze_coverage
from backend.controllers.metric_controller import AnalyzeRequest, analyze_metrics
from backend.models.coverage import CoverageAnalyzeRequest
from backend.repositories.dataset_repository import HumanEvalRepository
from backend.services.dataset_service import DatasetService
from backend.services.graph.ast_generator import ASTGraphGenerator
from backend.services.graph.cfg_generator import CFGGraphGenerator
from backend.services.graph.factory import GraphGeneratorFactory
from backend.services.metric_service import MetricService
from backend.services.mutation_service import MutationService
from backend.services.rl_agent import RLTestCoverageAgent


DECISION_CODE = """def get_student_score(score: int) -> str:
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
        return "FF"
"""

USER_TEST_CODE = """def test_passing_score():
    assert get_student_score(95) == "AA"
"""

CALC_CODE = '''def hesapla(a: int, b: int, islem: str) -> float:
    if islem == "topla":
        return a + b
    elif islem == "cikar":
        return a - b
    elif islem == "carp" and b != 0:
        return a * b
    return 0
'''

WEAK_TEST_CODE = """def test_only_add():
    assert hesapla(2, 3, "topla") == 5
"""

STRONG_TEST_CODE = """def test_all_ops():
    assert hesapla(5, 3, "topla") == 8
    assert hesapla(5, 3, "cikar") == 2
    assert hesapla(4, 3, "carp") == 12
    assert hesapla(4, 0, "carp") == 0
    assert hesapla(1, 2, "bilinmeyen") == 0
"""


class WhiteBoxMetricControllerTests(unittest.TestCase):
    """WB-01: Metrik denetleyicisinin doğrudan (HTTP'siz) çağrılması.

    Bu, belgedeki HomeController.Register örneğinin birebir muadilidir:
    controller = new HomeController() -> analyze_metrics(AnalyzeRequest(...))
    """

    def test_analyze_metrics_returns_at_least_10_metrics(self):
        request = AnalyzeRequest(code=DECISION_CODE)
        response = analyze_metrics(request)

        # Denetleyici Pydantic yanıt modeli döndürüyor mu?
        self.assertGreaterEqual(len(response.metric_items), 10)

        # White-box: iç metrik kimlikleri bilinerek doğrulanır.
        metric_ids = {m.id for m in response.metric_items}
        for expected in ("loc", "cc", "mi", "h_volume", "cfg_cc"):
            self.assertIn(expected, metric_ids)

        # 1 if + 5 elif = 6 karar noktası olmalı.
        self.assertGreaterEqual(response.decision_count, 6)
        self.assertGreaterEqual(response.loop_count, 0)
        # `if ... or ...` (2 koşul) + 5 elif + 1 taban = CC 8 -> Radon B derecesi
        self.assertEqual(response.cyclomatic_complexity, 8)
        self.assertEqual(response.cyclomatic_complexity_rank, "B")

    def test_analyze_metrics_halstead_and_cfg_are_consistent(self):
        response = MetricService.analyze_code(CALC_CODE)

        self.assertGreater(response.halstead.vocabulary, 0)
        self.assertGreater(response.halstead.volume, 0.0)
        self.assertGreater(response.halstead.difficulty, 0.0)
        # Radon, `and` BoolOp ifadesini +1 sayar (CC=5); CFG ise yalnızca
        # gerçek if/elif düğümlerini sayar (4). İki metrik farklı algoritmalardır.
        self.assertEqual(response.cyclomatic_complexity, 5)
        self.assertEqual(response.cfg_complexity, 4)
        self.assertGreaterEqual(response.maintainability_index, 0.0)
        self.assertLessEqual(response.maintainability_index, 100.0)


class WhiteBoxDatasetControllerTests(unittest.TestCase):
    """WB-02: Veri seti denetleyicisi ve sayfalama/arama iş mantığı."""

    def test_list_tasks_pagination_and_search(self):
        page = get_humaneval_tasks(search=None, page=1, page_size=10)
        self.assertEqual(page.total, 164)
        self.assertEqual(len(page.items), 10)
        self.assertEqual(page.total_pages, 17)

        search = get_humaneval_tasks(search="has_close_elements", page=1, page_size=20)
        self.assertGreaterEqual(search.total, 1)
        self.assertTrue(any("has_close_elements" in t.entry_point for t in search.items))

    def test_get_task_returns_full_code_and_404_semantics(self):
        task = get_humaneval_task("HumanEval/0")
        self.assertEqual(task.task_id, "HumanEval/0")
        self.assertIn("def has_close_elements", task.full_code)
        self.assertIn("assert", task.test)

        # Denetleyici olmayan görevde HTTPException(404) fırlatmalı.
        from fastapi import HTTPException

        with self.assertRaises(HTTPException) as ctx:
            get_humaneval_task("HumanEval/9999")
        self.assertEqual(ctx.exception.status_code, 404)


class WhiteBoxCoverageControllerTests(unittest.TestCase):
    """WB-03: RL Cover Rate denetleyicisi (Story-3 & Story-4)."""

    def test_coverage_controller_direct_call_with_rl(self):
        request = CoverageAnalyzeRequest(
            source_code=DECISION_CODE,
            test_code=USER_TEST_CODE,
            use_rl=True,
            rl_episodes=30,
            seed=42,
        )
        result = analyze_coverage(request)

        self.assertEqual(result.entry_point, "get_student_score")
        self.assertTrue(result.rl_enabled)
        self.assertEqual(result.rl_episodes_run, 30)
        self.assertEqual(result.user_test_count, 1)
        self.assertGreaterEqual(result.rl_test_count, 1)
        self.assertGreater(result.cover_rate, result.baseline_cover_rate)
        self.assertGreater(result.rl_gain, 0.0)
        self.assertGreaterEqual(result.cover_rate, 70.0)

        # Kapsanan + kapsanmayan satır = toplam yürütülebilir satır
        self.assertEqual(result.covered_count + result.uncovered_count, result.total_executable)
        # Satır bazlı rapor kaynak koddaki her satırı içermeli (Emma/ReSharper görünümü)
        self.assertEqual(len(result.line_details), len(DECISION_CODE.splitlines()))
        self.assertFalse(result.metadata.get("llm_used", True))


class WhiteBoxGraphStrategyTests(unittest.TestCase):
    """WB-04: Factory + Strategy kalıpları ve CFG/AST iç düğümleri."""

    def test_factory_returns_correct_strategy(self):
        self.assertIsInstance(GraphGeneratorFactory.get_generator("cfg"), CFGGraphGenerator)
        self.assertIsInstance(GraphGeneratorFactory.get_generator("ast"), ASTGraphGenerator)
        with self.assertRaises(ValueError):
            GraphGeneratorFactory.get_generator("unknown")

    def test_cfg_branch_and_loop_internal_structure(self):
        cfg = CFGGraphGenerator().generate(DECISION_CODE)

        self.assertEqual(cfg.graph_type, "cfg")
        self.assertGreaterEqual(cfg.cyclomatic_complexity, 7)
        self.assertTrue(any(n.node_type == "condition" for n in cfg.nodes))
        self.assertTrue(any(e.label == "True" for e in cfg.edges))
        self.assertTrue(any(e.label == "False" for e in cfg.edges))

        loop_code = "def f(n):\n    t = 0\n    for i in range(n):\n        t += i\n    return t\n"
        loop_cfg = CFGGraphGenerator().generate(loop_code)
        self.assertTrue(any(n.node_type == "loop" for n in loop_cfg.nodes))
        self.assertTrue(any(e.edge_type == "loop_back" for e in loop_cfg.edges))


class WhiteBoxMutationServiceTests(unittest.TestCase):
    """WB-05: Mutasyon skoru (Story-5) — güçlü test zayıf testten yüksek olmalı."""

    def test_strong_tests_kill_more_mutants_than_weak_tests(self):
        weak = MutationService.run(
            source_code=CALC_CODE,
            test_code=WEAK_TEST_CODE,
            rl_test_code="",
            entry_point="hesapla",
            max_mutants=20,
        )
        strong = MutationService.run(
            source_code=CALC_CODE,
            test_code=STRONG_TEST_CODE,
            rl_test_code="",
            entry_point="hesapla",
            max_mutants=20,
        )

        self.assertEqual(weak.total_mutants, strong.total_mutants)
        self.assertGreaterEqual(strong.total_mutants, 6)
        self.assertGreater(strong.mutation_score, weak.mutation_score)
        self.assertGreater(strong.killed_mutants, weak.killed_mutants)
        self.assertGreaterEqual(strong.execution_time_ms, 0.0)


class WhiteBoxRepositorySingletonTests(unittest.TestCase):
    """WB-06: Singleton repository ve arama indeksi."""

    def test_singleton_same_instance_and_dataset_loaded(self):
        repo_a = HumanEvalRepository()
        repo_b = HumanEvalRepository()

        self.assertIs(repo_a, repo_b)
        self.assertEqual(repo_a.count(), 164)
        self.assertIsNotNone(repo_a.get_by_id("0"))  # kısaltılmış ID çözümlenmeli
        self.assertIsNone(repo_a.get_by_id("HumanEval/9999"))

        service = DatasetService()
        self.assertEqual(service.get_total_count(), 164)
        self.assertIn("has_close_elements", service.get_full_code_for_task("HumanEval/0"))


class WhiteBoxRLAgentTests(unittest.TestCase):
    """WB-07: Tabular Q-Learning ajanının iç öğrenme döngüsü."""

    def test_q_learning_agent_improves_coverage_and_fills_q_table(self):
        from backend.services.coverage_tracer import extract_executable_lines

        executable_lines, _ = extract_executable_lines(DECISION_CODE)
        agent = RLTestCoverageAgent(
            source_code=DECISION_CODE,
            entry_point="get_student_score",
            executable_lines=executable_lines,
            baseline_covered=set(),
            episodes=25,
            seed=7,
        )
        output = agent.run()

        self.assertEqual(len(output["history"]), 25)
        self.assertGreater(len(output["rl_covered_lines"]), 0)
        self.assertGreater(output["total_reward"], 0.0)
        self.assertGreater(len(agent.q_table), 0)


if __name__ == "__main__":
    unittest.main(verbosity=2)
