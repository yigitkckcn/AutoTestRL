"""Graf Üreticileri Birim Testleri (AST & CFG & Factory)."""

import pytest
from backend.services.graph.factory import GraphGeneratorFactory
from backend.services.graph.ast_generator import ASTGraphGenerator
from backend.services.graph.cfg_generator import CFGGraphGenerator
from backend.models.graph import GraphData


def test_factory_get_generator():
    """GraphGeneratorFactory Factory kalıbının doğrulanması."""
    cfg_gen = GraphGeneratorFactory.get_generator("cfg")
    assert isinstance(cfg_gen, CFGGraphGenerator)

    ast_gen = GraphGeneratorFactory.get_generator("ast")
    assert isinstance(ast_gen, ASTGraphGenerator)

    with pytest.raises(ValueError):
        GraphGeneratorFactory.get_generator("invalid_type")  # type: ignore


def test_ast_generator_simple():
    """ASTGraphGenerator basit kod ayrıştırma testi."""
    code = "x = 42\ny = x + 1"
    ast_gen = ASTGraphGenerator()
    data = ast_gen.generate(code)

    assert isinstance(data, GraphData)
    assert data.graph_type == "ast"
    assert data.total_nodes > 0
    assert data.total_edges > 0
    assert any("Assign" in n.label for n in data.nodes)


def test_cfg_generator_conditional():
    """CFGGraphGenerator If-Else dallanma ve McCabe karmaşıklığı testi."""
    code = """
def check(val):
    if val > 0:
        return 1
    else:
        return -1
"""
    cfg_gen = CFGGraphGenerator()
    data = cfg_gen.generate(code)

    assert data.graph_type == "cfg"
    assert data.cyclomatic_complexity == 2
    assert any(n.node_type == "condition" for n in data.nodes)
    assert any(n.node_type == "entry" for n in data.nodes)
    assert any(n.node_type == "exit" for n in data.nodes)
    assert any(e.label == "True" for e in data.edges)
    assert any(e.label == "False" for e in data.edges)


def test_cfg_generator_loop():
    """CFGGraphGenerator For ve While döngü geri dönüş (loop_back) testi."""
    code = """
def count_down(n):
    total = 0
    while n > 0:
        total += n
        n -= 1
    return total
"""
    cfg_gen = CFGGraphGenerator()
    data = cfg_gen.generate(code)

    assert data.cyclomatic_complexity == 2
    assert any(n.node_type == "loop" for n in data.nodes)
    assert any(e.edge_type == "loop_back" for e in data.edges)


def test_cfg_generator_nested():
    """CFGGraphGenerator iç içe döngü ve koşul testi."""
    code = """
def search_matrix(matrix, target):
    for row in matrix:
        for val in row:
            if val == target:
                return True
    return False
"""
    cfg_gen = CFGGraphGenerator()
    data = cfg_gen.generate(code)

    # 2 for döngüsü + 1 if = CC 4
    assert data.cyclomatic_complexity == 4
    exit_nodes = [n for n in data.nodes if n.node_type == "exit"]
    assert len(exit_nodes) == 1
