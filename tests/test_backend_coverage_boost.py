"""
Backend kapsam oranını %92+ seviyesine çıkaran ek White-Box birim ve entegrasyon testleri.
"""
from fastapi.testclient import TestClient

from backend.main import app
from backend.services.dataset_service import DatasetService
from backend.services.graph.ast_generator import ASTGraphGenerator
from backend.services.graph.cfg_generator import CfgGenerator
from backend.services.metric_service import MetricService
from backend.services.rl_agent import RLTestCoverageAgent

client = TestClient(app)


# ---------------------------------------------------------------------------
# 1. backend/main.py & Controller Edge-Case Endpoint Testleri
# ---------------------------------------------------------------------------
def test_main_tasks_and_graph_analyze_endpoints():
    # /api/tasks listesi ve zorluk kovaları
    res = client.get("/api/tasks")
    assert res.status_code == 200
    tasks = res.json()
    assert len(tasks) == 164
    assert any(t["difficulty"] == "Kolay" for t in tasks)
    assert any(t["difficulty"] == "Orta" for t in tasks)
    assert any(t["difficulty"] == "Zor" for t in tasks)

    # /api/tasks/{task_id} başarılı & 404
    res_one = client.get("/api/tasks/HumanEval/0")
    assert res_one.status_code == 200
    assert res_one.json()["entry_point"] == "has_close_elements"

    res_missing = client.get("/api/tasks/HumanEval/9999")
    assert res_missing.status_code == 404

    # /api/graph/analyze CFG (true/false/loop/statement/return)
    sample_code = (
        "def demo(nums: list[int]) -> int:\n"
        "    total = 0\n"
        "    for x in nums:\n"
        "        if x > 0:\n"
        "            total += x\n"
        "        else:\n"
        "            continue\n"
        "    return total\n"
    )
    cfg_res = client.post(
        "/api/graph/analyze",
        json={"code": sample_code, "mode": "cfg", "direction": "TB"},
    )
    assert cfg_res.status_code == 200
    cfg_data = cfg_res.json()
    assert any(n["type"] == "loop" for n in cfg_data["nodes"])
    assert any(n["type"] == "decision" for n in cfg_data["nodes"])
    assert any(n["data"]["branchType"] == "true" for n in cfg_data["edges"])
    assert any(n["data"]["branchType"] == "false" for n in cfg_data["edges"])
    assert any(n["data"]["branchType"] == "loop" for n in cfg_data["edges"])

    # /api/graph/analyze AST
    ast_res = client.post(
        "/api/graph/analyze",
        json={"code": sample_code, "mode": "ast", "direction": "LR"},
    )
    assert ast_res.status_code == 200
    ast_data = ast_res.json()
    assert any("astDepth" in n["data"] for n in ast_data["nodes"])

    # Statik frontend sunumu (dist mevcutsa 200 döner)
    root_res = client.get("/")
    assert root_res.status_code in (200, 404)
    fav_res = client.get("/favicon.svg")
    assert fav_res.status_code in (200, 404)


def test_controller_error_and_404_paths():
    # Graph controller
    assert client.post("/api/graph/generate", json={"code": "   ", "graph_type": "cfg"}).status_code == 400
    assert client.get("/api/graph/humaneval/HumanEval/9999?graph_type=cfg").status_code == 404
    canonical_res = client.get("/api/graph/humaneval/HumanEval/0?graph_type=cfg&source_type=canonical")
    assert canonical_res.status_code == 200

    # Metric controller
    assert client.post("/api/metrics/analyze", json={"code": "   "}).status_code == 400
    assert client.get("/api/metrics/humaneval/HumanEval/9999").status_code == 404
    summary_res = client.get("/api/metrics/dataset/summary")
    assert summary_res.status_code == 200
    assert summary_res.json()["total_tasks"] == 164

    # Coverage & Quality & Batch 404 paths
    assert client.post("/api/coverage/humaneval/HumanEval/9999").status_code == 404
    assert client.post("/api/quality/humaneval/HumanEval/9999").status_code == 404
    assert client.get("/api/batch/datasets/NonExistentDS/tasks").status_code == 404


# ---------------------------------------------------------------------------
# 2. CFGGenerator & ASTGraphGenerator Dal Kapsama Testleri
# ---------------------------------------------------------------------------
def test_cfg_generator_advanced_constructs():
    gen = CfgGenerator()

    # SyntaxError yolu
    err_graph = gen.generate("def broken(:\n    pass")
    assert err_graph.total_nodes == 1
    assert "SyntaxError" in err_graph.nodes[0].label

    # Modül seviyesi (fonksiyonsuz) CFG
    mod_graph = gen.generate("x = 1\nif x > 0:\n    y = x + 1\n")
    assert mod_graph.entry_node_id == "entry"
    assert mod_graph.total_nodes >= 4

    # Çoklu fonksiyon + function_name seçimi + while..else, for..else, break, continue, raise, try..except..finally, >60 char
    complex_code = (
        "def first():\n"
        "    return 1\n\n"
        "def second(items):\n"
        "    very_long_variable_name_for_snippet_truncation_testing = sum(range(10))\n"
        "    i = 0\n"
        "    while i < 5:\n"
        "        i += 1\n"
        "        if i == 2:\n"
        "            continue\n"
        "        if i == 4:\n"
        "            break\n"
        "    else:\n"
        "        i = 0\n"
        "    for item in items:\n"
        "        if item < 0:\n"
        "            raise ValueError('negatif')\n"
        "    else:\n"
        "        i += 1\n"
        "    try:\n"
        "        val = 10 / max(i, 1)\n"
        "    except ZeroDivisionError:\n"
        "        val = 0\n"
        "    except Exception:\n"
        "        val = -1\n"
        "    finally:\n"
        "        i = val\n"
        "    return i\n"
    )
    g = gen.generate(complex_code, function_name="second")
    assert g.metadata.get("function_name") == "second"
    assert g.total_nodes >= 10
    labels = [n.label for n in g.nodes]
    assert any("break" in lbl for lbl in labels)
    assert any("continue" in lbl for lbl in labels)
    assert any("raise" in lbl for lbl in labels)
    assert any("except" in lbl for lbl in labels)


def test_ast_generator_all_node_types_and_depth_limit():
    gen = ASTGraphGenerator()

    # SyntaxError yolu
    err_ast = gen.generate("def broken(:")
    assert err_ast.total_nodes == 1
    assert err_ast.nodes[0].id == "error_0"

    rich_code = (
        "class Demo:\n"
        "    async def fetch(self, obj, x: int) -> int:\n"
        "        y = obj.value\n"
        "        x += 1\n"
        "        z = -x\n"
        "        while z < 10:\n"
        "            z = z + 1\n"
        "        s = 'this_is_a_very_long_string_constant_over_twenty_five_chars'\n"
        "        return len(s) + y\n"
    )
    ast_graph = gen.generate(rich_code, max_depth=4)
    assert ast_graph.total_nodes > 5
    labels = " ".join(n.label for n in ast_graph.nodes)
    assert "ClassDef:" in labels
    assert "AsyncFunctionDef:" in labels
    assert "While Loop" in labels


# ---------------------------------------------------------------------------
# 3. RL Agent Parametre Tipleri & Sezgisel Çıkarım Testleri
# ---------------------------------------------------------------------------
def test_rl_agent_all_parameter_kinds_and_heuristics():
    # Tipli tüm parametre çeşitleri (float, str, bool, list[int], list[float], list[str], dict)
    typed_code = (
        "def multi_typed(\n"
        "    ratio: float,\n"
        "    word: str,\n"
        "    active: bool,\n"
        "    ints: list[int],\n"
        "    floats: list[float],\n"
        "    words: list[str],\n"
        "    mapping: dict,\n"
        ") -> int:\n"
        "    if not active:\n"
        "        raise ValueError('inactive')\n"
        "    score = len(word) + len(ints) + len(floats) + len(words) + len(mapping)\n"
        "    if ratio > 1.0:\n"
        "        return score + 10\n"
        "    return score\n"
    )
    agent = RLTestCoverageAgent(
        source_code=typed_code,
        entry_point="multi_typed",
        executable_lines=[10, 11, 12, 13, 14, 15],
        baseline_covered=set(),
        episodes=18,
        seed=7,
    )
    res = agent.run()
    assert len(res["history"]) == 18
    assert len(res["rl_covered_lines"]) >= 3

    # Tipsiz ama sezgisel isimli parametreler
    untyped_code = (
        "def heuristic_fn(text, thresh, nums, is_valid, counts):\n"
        "    if is_valid and len(text) > 0 and thresh > 0:\n"
        "        return len(nums) + len(counts)\n"
        "    return 0\n"
    )
    agent2 = RLTestCoverageAgent(
        source_code=untyped_code,
        entry_point="heuristic_fn",
        executable_lines=[2, 3, 4],
        baseline_covered=set(),
        episodes=10,
        seed=11,
    )
    res2 = agent2.run()
    assert len(res2["history"]) == 10

    # Modül seviyesi (parametresiz) erken dönüş yolu
    agent_mod = RLTestCoverageAgent(
        source_code="x = 1",
        entry_point="module",
        executable_lines=[1],
        baseline_covered=set(),
        episodes=5,
    )
    res_mod = agent_mod.run()
    assert res_mod["rl_tests"] == []


# ---------------------------------------------------------------------------
# 4. MetricService & DatasetService Edge-Case Testleri
# ---------------------------------------------------------------------------
def test_metric_and_dataset_edge_cases():
    # SyntaxError durumunda Radon fallback yolu
    broken_metrics = MetricService.analyze_code("def broken(:\n    # comment\n    x = 1\n")
    assert broken_metrics.loc == 3
    assert broken_metrics.comments == 1
    assert broken_metrics.cyclomatic_complexity == 1

    # Boş/yorum-only kod
    empty_metrics = MetricService.analyze_code("# only comment\n\n")
    assert empty_metrics.sloc == 0

    # DatasetService fallback docstring çıkarımı ve yardımcılar
    ds = DatasetService()
    assert "Açıklama bulunamadı" in ds._extract_docstring_preview("def f():\n")
    assert "Custom comment" in ds._extract_docstring_preview("def f():\n    # Custom comment\n")
    assert ds.get_full_code_for_task("HumanEval/0") is not None
    assert ds.get_full_code_for_task("HumanEval/9999") is None
    assert ds.get_random_task() is not None
    assert ds.get_total_count() == 164
