"""
Abstract Syntax Tree (AST) Graf Üreticisi
Tasarım Kalıbı: Concrete Strategy
"""
import ast
from typing import List, Dict, Any, Optional
from backend.models.graph import GraphData, GraphNode, GraphEdge
from .base import BaseGraphGenerator


class ASTGraphGenerator(BaseGraphGenerator):
    """
    Python kodunu hiyerarşik Abstract Syntax Tree (AST) grafına dönüştüren üretici.
    """

    def generate(self, code: str, max_depth: int = 15, **kwargs) -> GraphData:
        try:
            tree = ast.parse(code)
        except SyntaxError as e:
            # Sözdizimi hatasını tek bir hata düğümü olarak döndür
            error_node = GraphNode(
                id="error_0",
                label=f"Sözdizimi Hatası (SyntaxError): {e.msg}",
                code_snippet=f"Satır {e.lineno}: {e.text or ''}",
                node_type="statement",
                line_start=e.lineno,
                line_end=e.lineno,
                properties={"error": True, "msg": str(e)}
            )
            return GraphData(
                graph_type="ast",
                nodes=[error_node],
                edges=[],
                cyclomatic_complexity=1,
                total_nodes=1,
                total_edges=0
            )

        nodes: List[GraphNode] = []
        edges: List[GraphEdge] = []
        node_counter = 0

        code_lines = code.splitlines()

        def get_source_segment(node: ast.AST) -> str:
            lineno = getattr(node, "lineno", None)
            end_lineno = getattr(node, "end_lineno", lineno)
            if lineno is not None and 1 <= lineno <= len(code_lines):
                if end_lineno is not None and end_lineno <= len(code_lines):
                    return "\n".join(code_lines[lineno - 1:end_lineno]).strip()
                return code_lines[lineno - 1].strip()
            return ""

        def extract_label(node: ast.AST) -> str:
            name = node.__class__.__name__
            if isinstance(node, ast.FunctionDef):
                return f"FunctionDef: {node.name}()"
            elif isinstance(node, ast.AsyncFunctionDef):
                return f"AsyncFunctionDef: {node.name}()"
            elif isinstance(node, ast.ClassDef):
                return f"ClassDef: {node.name}"
            elif isinstance(node, ast.Name):
                return f"Name: {node.id}"
            elif isinstance(node, ast.Constant):
                val_str = repr(node.value)
                if len(val_str) > 25:
                    val_str = val_str[:22] + "..."
                return f"Constant: {val_str}"
            elif isinstance(node, ast.arg):
                return f"Arg: {node.arg}"
            elif isinstance(node, ast.Attribute):
                return f"Attr: .{node.attr}"
            elif isinstance(node, ast.Call):
                func_name = getattr(node.func, "id", getattr(node.func, "attr", "call"))
                return f"Call: {func_name}()"
            elif isinstance(node, ast.Return):
                return "Return"
            elif isinstance(node, ast.If):
                return "If Condition"
            elif isinstance(node, ast.For):
                return "For Loop"
            elif isinstance(node, ast.While):
                return "While Loop"
            elif isinstance(node, ast.Compare):
                return "Compare"
            elif isinstance(node, ast.BinOp):
                return f"BinOp ({node.op.__class__.__name__})"
            elif isinstance(node, ast.UnaryOp):
                return f"UnaryOp ({node.op.__class__.__name__})"
            elif isinstance(node, ast.Assign):
                return "Assign (=)"
            elif isinstance(node, ast.AugAssign):
                return f"AugAssign ({node.op.__class__.__name__}=)"
            return name

        def walk_ast(current_ast: ast.AST, parent_id: Optional[str] = None, edge_label: str = "", depth: int = 0):
            nonlocal node_counter
            if depth > max_depth:
                return

            current_id = f"ast_{node_counter}"
            node_counter += 1

            label = extract_label(current_ast)
            snippet = get_source_segment(current_ast)
            line_start = getattr(current_ast, "lineno", None)
            line_end = getattr(current_ast, "end_lineno", line_start)

            # Node ekle
            nodes.append(GraphNode(
                id=current_id,
                label=label,
                code_snippet=snippet,
                node_type="ast",
                line_start=line_start,
                line_end=line_end,
                properties={
                    "ast_type": current_ast.__class__.__name__,
                    "depth": depth,
                    "fields": [f for f in getattr(current_ast, "_fields", [])]
                }
            ))

            if parent_id is not None:
                edges.append(GraphEdge(
                    id=f"edge_{parent_id}_{current_id}",
                    source=parent_id,
                    target=current_id,
                    label=edge_label,
                    edge_type="ast_child"
                ))

            # Çocukları gez
            for field, value in ast.iter_fields(current_ast):
                if isinstance(value, list):
                    for idx, item in enumerate(value):
                        if isinstance(item, ast.AST):
                            walk_ast(item, current_id, f"{field}[{idx}]", depth + 1)
                elif isinstance(value, ast.AST):
                    walk_ast(value, current_id, field, depth + 1)

        walk_ast(tree, depth=0)

        return GraphData(
            graph_type="ast",
            nodes=nodes,
            edges=edges,
            cyclomatic_complexity=1,
            total_nodes=len(nodes),
            total_edges=len(edges),
            entry_node_id=nodes[0].id if nodes else None,
            exit_node_ids=[nodes[-1].id] if nodes else [],
            metadata={"tree_depth": max([n.properties.get("depth", 0) for n in nodes]) if nodes else 0}
        )


# İsimlendirme uyumluluğu için alias
AstGenerator = ASTGraphGenerator

