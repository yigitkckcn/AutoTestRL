"""Control Flow Graph (CFG) Oluşturucu (Concrete Strategy).

AST ağacını gezerek temel blokları, dallanma düğümlerini (If, While, For),
döngü geri dönüşlerini ve çıkış noktalarını belirler.
McCabe Döngüsel Karmaşıklığını (E - N + 2) hesaplar.
"""

import ast
from typing import Any, Dict, List, Optional, Tuple

from backend.models.graph import GraphData, GraphEdgeType
from backend.services.graph.base import BaseGraphGenerator
from backend.services.graph.cfg_builder import CFGBuilder

# (source_node_id, edge_label, edge_type)
PendingEdge = Tuple[str, str, GraphEdgeType]


class CfgGenerator(BaseGraphGenerator):
    """Python kaynak kodundan Kontrol Akış Çizgesi (CFG) üreten strateji sınıfı."""

    def __init__(self) -> None:
        self._builder: CFGBuilder = CFGBuilder()
        self._exit_id: str = ""
        # Her döngü için (loop_target_id, break_list, continue_list)
        self._loop_stack: List[Tuple[str, List[PendingEdge], List[PendingEdge]]] = []

    def generate(self, code: str, **kwargs: Any) -> GraphData:
        """Kaynak koddan CFG üretir."""
        self._builder = CFGBuilder()
        self._loop_stack = []

        try:
            tree = ast.parse(code)
        except SyntaxError as e:
            # Sözdizimi hatası durumunda tek hata düğümlü CFG döner
            err_node = self._builder.create_node(
                node_type="statement",
                label=f"SyntaxError: {e.msg}",
                code_snippet=str(e),
                line_start=e.lineno,
                line_end=e.lineno,
            )
            self._builder.set_entry_node(err_node)
            self._builder.add_exit_node(err_node)
            return self._builder.build()

        target_func_name = kwargs.get("function_name")

        # Hedef fonksiyonu bul veya ilk fonksiyonu seç
        target_fn: Optional[ast.FunctionDef] = None
        all_funcs: List[ast.FunctionDef] = [
            node for node in tree.body if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef))
        ]

        if target_func_name:
            for fn in all_funcs:
                if fn.name == target_func_name:
                    target_fn = fn
                    break

        if not target_fn and all_funcs:
            target_fn = all_funcs[0]

        if target_fn:
            self._build_function_cfg(target_fn)
        else:
            self._build_module_cfg(tree)

        return self._builder.build()

    def _build_function_cfg(self, fn: ast.FunctionDef) -> None:
        """Belirtilen fonksiyon için CFG inşasını gerçekleştirir."""
        args_str = ", ".join(a.arg for a in fn.args.args)
        entry_label = f"def {fn.name}({args_str})"
        self._builder.set_metadata("function_name", fn.name)

        entry_id = self._builder.create_node(
            node_type="entry",
            label=f"Entry: {entry_label}",
            code_snippet=f"def {fn.name}({args_str}):",
            line_start=fn.lineno,
            line_end=fn.lineno,
            custom_id="entry",
        )
        self._builder.set_entry_node(entry_id)

        self._exit_id = self._builder.create_node(
            node_type="exit",
            label=f"Exit: {fn.name}",
            code_snippet="",
            line_start=getattr(fn, "end_lineno", fn.lineno),
            line_end=getattr(fn, "end_lineno", fn.lineno),
            custom_id="exit",
        )
        self._builder.add_exit_node(self._exit_id)

        incoming: List[PendingEdge] = [(entry_id, "", "flow")]

        # Docstring varsa CFG hesaplamasını şişirmemesi için ayıkla
        statements = list(fn.body)
        if (
            statements
            and isinstance(statements[0], ast.Expr)
            and isinstance(getattr(statements[0], "value", None), ast.Constant)
            and isinstance(statements[0].value.value, str)
        ):
            doc = statements[0].value.value
            self._builder.set_metadata("docstring", doc)
            statements = statements[1:]

        outgoing = self._process_statements(statements, incoming)

        # Fonksiyonun sonundan sarkan akışları Exit düğümüne bağla
        for src, lbl, etype in outgoing:
            self._builder.add_edge(src, self._exit_id, label=lbl, edge_type=etype)

    def _build_module_cfg(self, tree: ast.Module) -> None:
        """Fonksiyon içermeyen kod parçacıkları için modül düzeyinde CFG üretir."""
        entry_id = self._builder.create_node(
            node_type="entry",
            label="Entry: Module",
            code_snippet="",
            line_start=1,
            line_end=1,
            custom_id="entry",
        )
        self._builder.set_entry_node(entry_id)

        self._exit_id = self._builder.create_node(
            node_type="exit",
            label="Exit: Module",
            code_snippet="",
            line_start=getattr(tree, "end_lineno", 1),
            line_end=getattr(tree, "end_lineno", 1),
            custom_id="exit",
        )
        self._builder.add_exit_node(self._exit_id)

        incoming: List[PendingEdge] = [(entry_id, "", "flow")]
        outgoing = self._process_statements(tree.body, incoming)

        for src, lbl, etype in outgoing:
            self._builder.add_edge(src, self._exit_id, label=lbl, edge_type=etype)

    def _connect_pending(self, pending: List[PendingEdge], target_id: str) -> None:
        """Tüm bekleyen kenarları hedef düğüme bağlar."""
        for src, lbl, etype in pending:
            self._builder.add_edge(src, target_id, label=lbl, edge_type=etype)

    def _format_snippet(self, node: ast.AST, max_chars: int = 60) -> str:
        """AST düğümünden okunabilir kod parçası üretir."""
        try:
            raw = ast.unparse(node).strip()
            first_line = raw.splitlines()[0]
            if len(first_line) > max_chars:
                return first_line[:max_chars] + "..."
            return first_line
        except Exception:
            return type(node).__name__

    def _process_statements(
        self, statements: List[ast.stmt], incoming: List[PendingEdge]
    ) -> List[PendingEdge]:
        """İfadeler listesini sıralı işleyerek çıkış akışlarını döner."""
        current_pending = list(incoming)

        for stmt in statements:
            if not current_pending:
                # Önceki tüm kollar return/break/raise ile sonlanmış
                break

            current_pending = self._process_statement(stmt, current_pending)

        return current_pending

    def _process_statement(
        self, stmt: ast.stmt, incoming: List[PendingEdge]
    ) -> List[PendingEdge]:
        """Tek bir AST ifadesini işler."""
        line_start = getattr(stmt, "lineno", None)
        line_end = getattr(stmt, "end_lineno", line_start)
        snippet = self._format_snippet(stmt)

        # 1. Return İfadesi
        if isinstance(stmt, ast.Return):
            val_str = f"return {ast.unparse(stmt.value)}" if stmt.value else "return"
            ret_id = self._builder.create_node(
                node_type="return",
                label=val_str,
                code_snippet=snippet,
                line_start=line_start,
                line_end=line_end,
            )
            self._connect_pending(incoming, ret_id)
            self._builder.add_edge(ret_id, self._exit_id, label="", edge_type="flow")
            return []

        # 2. Raise İfadesi
        if isinstance(stmt, ast.Raise):
            exc_str = f"raise {ast.unparse(stmt.exc)}" if stmt.exc else "raise"
            raise_id = self._builder.create_node(
                node_type="statement",
                label=exc_str,
                code_snippet=snippet,
                line_start=line_start,
                line_end=line_end,
            )
            self._connect_pending(incoming, raise_id)
            self._builder.add_edge(raise_id, self._exit_id, label="raise", edge_type="flow")
            return []

        # 3. Break İfadesi
        if isinstance(stmt, ast.Break):
            break_id = self._builder.create_node(
                node_type="statement",
                label="break",
                code_snippet="break",
                line_start=line_start,
                line_end=line_end,
            )
            self._connect_pending(incoming, break_id)
            if self._loop_stack:
                _, loop_breaks, _ = self._loop_stack[-1]
                loop_breaks.append((break_id, "", "flow"))
            return []

        # 4. Continue İfadesi
        if isinstance(stmt, ast.Continue):
            cont_id = self._builder.create_node(
                node_type="statement",
                label="continue",
                code_snippet="continue",
                line_start=line_start,
                line_end=line_end,
            )
            self._connect_pending(incoming, cont_id)
            if self._loop_stack:
                loop_header_id, _, loop_continues = self._loop_stack[-1]
                loop_continues.append((cont_id, "loop_back", "loop_back"))
            return []

        # 5. If Koşulu
        if isinstance(stmt, ast.If):
            test_str = self._format_snippet(stmt.test)
            cond_id = self._builder.create_node(
                node_type="condition",
                label=f"if {test_str}",
                code_snippet=ast.unparse(stmt.test),
                line_start=line_start,
                line_end=line_end,
            )
            self._connect_pending(incoming, cond_id)

            # True Kolu
            true_incoming: List[PendingEdge] = [(cond_id, "True", "true_branch")]
            body_outgoing = self._process_statements(stmt.body, true_incoming)

            # False / Else Kolu
            if stmt.orelse:
                false_incoming: List[PendingEdge] = [(cond_id, "False", "false_branch")]
                else_outgoing = self._process_statements(stmt.orelse, false_incoming)
            else:
                else_outgoing = [(cond_id, "False", "false_branch")]

            return body_outgoing + else_outgoing

        # 6. While Döngüsü
        if isinstance(stmt, ast.While):
            test_str = self._format_snippet(stmt.test)
            loop_id = self._builder.create_node(
                node_type="loop",
                label=f"while {test_str}",
                code_snippet=ast.unparse(stmt.test),
                line_start=line_start,
                line_end=line_end,
            )
            self._connect_pending(incoming, loop_id)

            loop_breaks: List[PendingEdge] = []
            loop_continues: List[PendingEdge] = []
            self._loop_stack.append((loop_id, loop_breaks, loop_continues))

            # Döngü gövdesi
            body_incoming: List[PendingEdge] = [(loop_id, "True", "true_branch")]
            body_outgoing = self._process_statements(stmt.body, body_incoming)

            # Gövdenin sonu ve continue ifadeleri döngü başına döner
            for src, lbl, etype in body_outgoing + loop_continues:
                self._builder.add_edge(src, loop_id, label="loop_back", edge_type="loop_back")

            self._loop_stack.pop()

            # False kolu (döngü sonlandığında)
            if stmt.orelse:
                else_incoming: List[PendingEdge] = [(loop_id, "False", "false_branch")]
                else_outgoing = self._process_statements(stmt.orelse, else_incoming)
            else:
                else_outgoing = [(loop_id, "False", "false_branch")]

            return else_outgoing + loop_breaks

        # 7. For Döngüsü
        if isinstance(stmt, ast.For):
            iter_str = f"for {ast.unparse(stmt.target)} in {self._format_snippet(stmt.iter)}"
            loop_id = self._builder.create_node(
                node_type="loop",
                label=iter_str,
                code_snippet=iter_str,
                line_start=line_start,
                line_end=line_end,
            )
            self._connect_pending(incoming, loop_id)

            loop_breaks = []
            loop_continues = []
            self._loop_stack.append((loop_id, loop_breaks, loop_continues))

            body_incoming = [(loop_id, "True", "true_branch")]
            body_outgoing = self._process_statements(stmt.body, body_incoming)

            # Döngü başına geri dönüş kenarı
            for src, lbl, etype in body_outgoing + loop_continues:
                self._builder.add_edge(src, loop_id, label="loop_back", edge_type="loop_back")

            self._loop_stack.pop()

            if stmt.orelse:
                else_incoming = [(loop_id, "False", "false_branch")]
                else_outgoing = self._process_statements(stmt.orelse, else_incoming)
            else:
                else_outgoing = [(loop_id, "False", "false_branch")]

            return else_outgoing + loop_breaks

        # 8. Try / Except
        if isinstance(stmt, ast.Try):
            try_id = self._builder.create_node(
                node_type="statement",
                label="try",
                code_snippet="try:",
                line_start=line_start,
                line_end=line_end,
            )
            self._connect_pending(incoming, try_id)

            try_incoming: List[PendingEdge] = [(try_id, "", "flow")]
            try_outgoing = self._process_statements(stmt.body, try_incoming)

            handlers_outgoing: List[PendingEdge] = []
            for handler in stmt.handlers:
                h_name = ast.unparse(handler.type) if handler.type else "Exception"
                h_id = self._builder.create_node(
                    node_type="condition",
                    label=f"except {h_name}",
                    code_snippet=f"except {h_name}:",
                    line_start=handler.lineno,
                    line_end=getattr(handler, "end_lineno", handler.lineno),
                )
                self._builder.add_edge(try_id, h_id, label="on_error", edge_type="flow")
                h_incoming: List[PendingEdge] = [(h_id, "", "flow")]
                h_out = self._process_statements(handler.body, h_incoming)
                handlers_outgoing.extend(h_out)

            final_outgoing = try_outgoing + handlers_outgoing
            if stmt.finalbody:
                final_outgoing = self._process_statements(stmt.finalbody, final_outgoing)

            return final_outgoing

        # 9. Sıralı Temel İfade (Assign, AugAssign, Expr, Pass, Assert vb.)
        node_id = self._builder.create_node(
            node_type="statement",
            label=snippet,
            code_snippet=ast.unparse(stmt),
            line_start=line_start,
            line_end=line_end,
            properties={"stmt_class": type(stmt).__name__},
        )
        self._connect_pending(incoming, node_id)
        return [(node_id, "", "flow")]


# İsimlendirme uyumluluğu için alias
CFGGraphGenerator = CfgGenerator



# İsim uyumluluğu için alias
CFGGraphGenerator = CfgGenerator

