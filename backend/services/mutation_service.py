"""
User Story-5: AST Tabanlı Mutasyon Testi Motoru (Mutation Testing Engine).
Python AST üzerinde klasik mutasyon operatörleri (ROR, AOR, LCR, BCR, CNR, UOI, RVR)
uygular ve üretilen mutantları izole alt süreçte (sonsuz döngü adım korumalı)
kullanıcı + RL test paketine karşı çalıştırarak Mutation Score hesaplar.
"""
import ast
import copy
import json
import math
import subprocess
import sys
import textwrap
import time
from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Set, Tuple

from backend.models.test_quality import (
    MutantDetail,
    MutationSummary,
    OperatorMutationStat,
)


OPERATOR_LABELS: Dict[str, str] = {
    "ROR": "İlişkisel Operatör (ROR)",
    "AOR": "Aritmetik Operatör (AOR)",
    "LCR": "Mantıksal Bağlaç (LCR)",
    "BCR": "Boolean Sabit (BCR)",
    "CNR": "Sayısal Sabit (CNR)",
    "UOI": "Tekli Operatör (UOI)",
    "RVR": "Dönüş Değeri (RVR)",
}


@dataclass
class _MutantCandidate:
    operator: str
    line: int
    original: str
    mutated: str
    code: str


def _collect_skip_ids(tree: ast.AST) -> Set[int]:
    """Docstring, import ve tip ek açıklaması (annotation) düğüm kimliklerini toplar."""
    skip: Set[int] = set()

    def mark_subtree(node: Optional[ast.AST]) -> None:
        if node is None:
            return
        for child in ast.walk(node):
            skip.add(id(child))

    def mark_docstring(body: List[ast.stmt]) -> None:
        if (
            body
            and isinstance(body[0], ast.Expr)
            and isinstance(body[0].value, ast.Constant)
            and isinstance(body[0].value.value, str)
        ):
            mark_subtree(body[0])

    if isinstance(tree, ast.Module):
        mark_docstring(tree.body)

    for node in ast.walk(tree):
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            mark_docstring(node.body)
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            mark_subtree(node.returns)
            for arg in (
                list(node.args.posonlyargs)
                + list(node.args.args)
                + list(node.args.kwonlyargs)
            ):
                mark_subtree(arg.annotation)
            if node.args.vararg:
                mark_subtree(node.args.vararg.annotation)
            if node.args.kwarg:
                mark_subtree(node.args.kwarg.annotation)
        elif isinstance(node, ast.AnnAssign):
            mark_subtree(node.annotation)
        elif isinstance(node, (ast.Import, ast.ImportFrom)):
            mark_subtree(node)

    return skip


def _index_nodes(tree: ast.AST) -> List[ast.AST]:
    """Deterministik DFS sırasıyla tüm AST düğümlerini listeler."""
    ordered: List[ast.AST] = []

    def visit(n: ast.AST) -> None:
        ordered.append(n)
        for child in ast.iter_child_nodes(n):
            visit(child)

    visit(tree)
    return ordered


def _parent_map(tree: ast.AST) -> Dict[int, ast.AST]:
    parents: Dict[int, ast.AST] = {}
    for parent in ast.walk(tree):
        for child in ast.iter_child_nodes(parent):
            parents[id(child)] = parent
    return parents


def _snippet(node: ast.AST, max_len: int = 90) -> str:
    try:
        txt = ast.unparse(node).strip().replace("\n", " ")
    except Exception:
        txt = type(node).__name__
    return txt if len(txt) <= max_len else txt[: max_len - 3] + "..."


class ASTMutantGenerator:
    """Kaynak koddan tek-nokta (first-order) AST mutantları üretir."""

    ROR_MAP: Dict[type, List[type]] = {
        ast.Lt: [ast.LtE, ast.GtE],
        ast.LtE: [ast.Lt, ast.Gt],
        ast.Gt: [ast.GtE, ast.LtE],
        ast.GtE: [ast.Gt, ast.Lt],
        ast.Eq: [ast.NotEq],
        ast.NotEq: [ast.Eq],
    }

    AOR_MAP: Dict[type, type] = {
        ast.Add: ast.Sub,
        ast.Sub: ast.Add,
        ast.Mult: ast.Add,
        ast.Div: ast.Mult,
        ast.FloorDiv: ast.Mult,
        ast.Mod: ast.Mult,
    }

    @classmethod
    def generate(cls, source_code: str, max_mutants: int = 25) -> List[_MutantCandidate]:
        try:
            tree = ast.parse(source_code)
        except SyntaxError:
            return []

        skip_ids = _collect_skip_ids(tree)
        nodes = _index_nodes(tree)
        parents = _parent_map(tree)

        # Fonksiyon varsa sadece fonksiyon gövdelerini, yoksa tüm modülü hedefle
        has_funcs = any(isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)) for n in tree.body)
        fn_node_ids: Set[int] = set()
        if has_funcs:
            for n in tree.body:
                if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)):
                    for stmt in n.body:
                        for sub in ast.walk(stmt):
                            fn_node_ids.add(id(sub))

        raw_candidates: List[_MutantCandidate] = []
        seen_codes: Set[str] = {ast.unparse(tree)}

        def emit(node_idx: int, operator: str, line: int, orig_snippet: str, mutator) -> None:
            tree_copy = copy.deepcopy(tree)
            copy_nodes = _index_nodes(tree_copy)
            target = copy_nodes[node_idx]
            mut_node = mutator(target, tree_copy)
            if mut_node is None:
                return
            try:
                mut_code = ast.unparse(tree_copy)
            except Exception:
                return
            if mut_code in seen_codes:
                return
            seen_codes.add(mut_code)
            raw_candidates.append(
                _MutantCandidate(
                    operator=operator,
                    line=line,
                    original=orig_snippet,
                    mutated=_snippet(mut_node),
                    code=mut_code,
                )
            )

        for idx, node in enumerate(nodes):
            if id(node) in skip_ids:
                continue
            if has_funcs and id(node) not in fn_node_ids:
                continue

            lineno = getattr(node, "lineno", 1)

            # 1. ROR: İlişkisel operatör değişimi (<, <=, >, >=, ==, !=)
            if isinstance(node, ast.Compare) and node.ops:
                orig_s = _snippet(node)
                for op_i, op in enumerate(node.ops):
                    replacements = cls.ROR_MAP.get(type(op), [])
                    for rep_cls in replacements[:1]:
                        def _mut_ror(target, _tc, _oi=op_i, _rc=rep_cls):
                            target.ops[_oi] = _rc()
                            return target
                        emit(idx, "ROR", lineno, orig_s, _mut_ror)

            # 2. AOR: Aritmetik operatör değişimi (+, -, *, /, //, %)
            elif isinstance(node, ast.BinOp) and type(node.op) in cls.AOR_MAP:
                orig_s = _snippet(node)
                rep_cls = cls.AOR_MAP[type(node.op)]
                def _mut_aor(target, _tc, _rc=rep_cls):
                    target.op = _rc()
                    return target
                emit(idx, "AOR", lineno, orig_s, _mut_aor)

            elif isinstance(node, ast.AugAssign) and type(node.op) in cls.AOR_MAP:
                orig_s = _snippet(node)
                rep_cls = cls.AOR_MAP[type(node.op)]
                def _mut_augaor(target, _tc, _rc=rep_cls):
                    target.op = _rc()
                    return target
                emit(idx, "AOR", lineno, orig_s, _mut_augaor)

            # 3. LCR: Mantıksal bağlaç değişimi (and <-> or)
            elif isinstance(node, ast.BoolOp) and isinstance(node.op, (ast.And, ast.Or)):
                orig_s = _snippet(node)
                rep_cls = ast.Or if isinstance(node.op, ast.And) else ast.And
                def _mut_lcr(target, _tc, _rc=rep_cls):
                    target.op = _rc()
                    return target
                emit(idx, "LCR", lineno, orig_s, _mut_lcr)

            # 4. BCR: Boolean sabit tersleme (True <-> False)
            elif isinstance(node, ast.Constant) and isinstance(node.value, bool):
                orig_s = _snippet(node)
                new_val = not node.value
                def _mut_bcr(target, _tc, _nv=new_val):
                    target.value = _nv
                    return target
                emit(idx, "BCR", lineno, orig_s, _mut_bcr)

            # 5. UOI: Tekli operatör (not x -> x, -x -> +x)
            elif isinstance(node, ast.UnaryOp) and isinstance(node.op, (ast.Not, ast.USub)):
                orig_s = _snippet(node)
                if isinstance(node.op, ast.USub):
                    def _mut_usub(target, _tc):
                        target.op = ast.UAdd()
                        return target
                    emit(idx, "UOI", lineno, orig_s, _mut_usub)
                else:
                    # `not x` -> `bool(x)` yerine AST içinde ebeveynde doğrudan `x` ile değiştir
                    def _mut_not(target, tc):
                        p_map = _parent_map(tc)
                        parent = p_map.get(id(target))
                        if parent is None:
                            return None
                        for field_name, field_val in ast.iter_fields(parent):
                            if field_val is target:
                                setattr(parent, field_name, target.operand)
                                return target.operand
                            if isinstance(field_val, list):
                                for li, elem in enumerate(field_val):
                                    if elem is target:
                                        field_val[li] = target.operand
                                        return target.operand
                        return None
                    emit(idx, "UOI", lineno, orig_s, _mut_not)

            # 6. CNR: Sayısal sabit değişimi (n -> n + 1 veya 0 -> 1)
            elif (
                isinstance(node, ast.Constant)
                and isinstance(node.value, (int, float))
                and not isinstance(node.value, bool)
            ):
                # `-1` gibi UnaryOp(USub, Constant(1)) içinde zaten UOI varsa yine de sabit değişimi geçerli
                parent = parents.get(id(node))
                # Çok büyük sabitleri veya slice sabitlerini atlamadan temiz değişim yap
                if isinstance(node.value, int):
                    new_val = 1 if node.value == 0 else (0 if node.value == 1 else node.value + 1)
                else:
                    # Kayan noktalı sıfır karşılaştırmasında doğrudan eşitlik yerine tolerans kullan
                    new_val = 1.0 if math.isclose(node.value, 0.0, abs_tol=1e-12) else round(node.value + 1.0, 4)
                orig_s = _snippet(parent) if isinstance(parent, (ast.Compare, ast.BinOp, ast.Assign)) else _snippet(node)
                def _mut_cnr(target, _tc, _nv=new_val):
                    target.value = _nv
                    return target
                emit(idx, "CNR", lineno, orig_s, _mut_cnr)

            # 7. RVR: Return değeri yerine None döndürme (boolean olmayan dönüşler için)
            elif (
                isinstance(node, ast.Return)
                and node.value is not None
                and not (isinstance(node.value, ast.Constant) and (node.value.value is None or isinstance(node.value.value, bool)))
            ):
                orig_s = _snippet(node)
                def _mut_rvr(target, _tc):
                    target.value = ast.Constant(value=None)
                    return target
                emit(idx, "RVR", lineno, orig_s, _mut_rvr)

        if len(raw_candidates) <= max_mutants:
            return raw_candidates

        # Operatör çeşitliliğini koruyarak dengeli seçim (round-robin)
        buckets: Dict[str, List[_MutantCandidate]] = {}
        priority = ["ROR", "AOR", "LCR", "BCR", "UOI", "CNR", "RVR"]
        for c in raw_candidates:
            buckets.setdefault(c.operator, []).append(c)

        selected: List[_MutantCandidate] = []
        while len(selected) < max_mutants:
            progressed = False
            for op in priority:
                lst = buckets.get(op)
                if lst:
                    selected.append(lst.pop(0))
                    progressed = True
                    if len(selected) >= max_mutants:
                        break
            if not progressed:
                break

        selected.sort(key=lambda m: (m.line, m.operator))
        return selected


# İzole alt süreçte mutant değerlendirme betiği (Windows/Linux/macOS uyumlu adım koruması ile)
_MUTATION_RUNNER = textwrap.dedent(r'''
import ast
import json
import sys
import time

payload = json.loads(sys.stdin.read())
source_code = payload["source_code"]
test_code = payload.get("test_code", "")
rl_test_code = payload.get("rl_test_code", "")
entry_point = payload.get("entry_point", "")
mutants = payload.get("mutants", [])

class _MutantTimeoutError(BaseException):
    pass

def _extract_test_units(code_text, source_label, entry_pt):
    """Test kodundan çalıştırılabilir birimlerin (name, kind, payload) listesini çıkarır."""
    units = []
    if not code_text or not code_text.strip():
        return units, None
    try:
        tree = ast.parse(code_text, filename=f"<{source_label}_test>")
    except SyntaxError:
        return units, None

    has_check = any(isinstance(n, ast.FunctionDef) and n.name == "check" for n in tree.body)
    test_fns = [n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name.startswith("test")]

    if has_check:
        check_node = next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == "check")
        helper_body = [n for n in tree.body if n is not check_node]
        helper_src = ast.unparse(ast.Module(body=helper_body, type_ignores=[])) if helper_body else ""
        a_idx = 0
        for stmt in check_node.body:
            if isinstance(stmt, ast.Assert):
                a_idx += 1
                units.append({
                    "name": f"Kullanıcı Test #{a_idx}" if source_label == "user" else f"RL Test #{a_idx}",
                    "mode": "check_stmt",
                    "helper_src": helper_src,
                    "stmt_src": ast.unparse(stmt),
                })
        return units, "check"

    if test_fns:
        # Eğer RL üretimi tek fonksiyon (def test_rl_generated_*) içindeyse her assert/try bloğunu ayrı birim yap
        if source_label == "rl" and len(test_fns) == 1:
            fn = test_fns[0]
            t_idx = 0
            for stmt in fn.body:
                if isinstance(stmt, (ast.Assert, ast.Try)):
                    t_idx += 1
                    units.append({
                        "name": f"RL Test #{t_idx}",
                        "mode": "top_stmt",
                        "helper_src": "",
                        "stmt_src": ast.unparse(stmt),
                    })
            if units:
                return units, "rl_stmts"

        # Kullanıcı test fonksiyonlarını tek tek koş
        for fn in test_fns:
            units.append({
                "name": fn.name,
                "mode": "fn_call",
                "full_src": code_text,
                "fn_name": fn.name,
            })
        return units, "fns"

    # Üst düzey ifadeler / assert listesi
    a_idx = 0
    for stmt in tree.body:
        if isinstance(stmt, (ast.Assert, ast.Expr)):
            a_idx += 1
            units.append({
                "name": f"Test İfadesi #{a_idx}" if source_label == "user" else f"RL Test #{a_idx}",
                "mode": "top_stmt",
                "helper_src": "",
                "stmt_src": ast.unparse(stmt),
            })
    return units, "stmts"


def _run_unit(namespace, unit, entry_pt, step_limit):
    steps = [0]
    def tracer(frame, event, arg):
        if event == "line":
            steps[0] += 1
            if steps[0] > step_limit:
                raise _MutantTimeoutError("Sonsuz döngü / adım sınırı aşıldı")
        return tracer

    mode = unit["mode"]
    if mode == "check_stmt":
        if entry_pt not in namespace:
            raise RuntimeError(f"Hedef fonksiyon bulunamadı: {entry_pt}")
        run_ns = dict(namespace)
        if unit.get("helper_src"):
            exec(compile(unit["helper_src"], "<helper>", "exec"), run_ns)
        run_ns["candidate"] = namespace[entry_pt]
        code_obj = compile(unit["stmt_src"], "<check_stmt>", "exec")
        sys.settrace(tracer)
        try:
            exec(code_obj, run_ns)
        finally:
            sys.settrace(None)
    elif mode == "fn_call":
        run_ns = dict(namespace)
        exec(compile(unit["full_src"], "<test_fn>", "exec"), run_ns)
        fn = run_ns[unit["fn_name"]]
        sys.settrace(tracer)
        try:
            fn()
        finally:
            sys.settrace(None)
    else:
        run_ns = dict(namespace)
        code_obj = compile(unit["stmt_src"], "<top_stmt>", "exec")
        sys.settrace(tracer)
        try:
            exec(code_obj, run_ns)
        finally:
            sys.settrace(None)
    return steps[0]


# 1. Orijinal kaynak kodu derle ve yükle
orig_ns = {"__name__": "__autotest_mut__"}
try:
    exec(compile(source_code, "<orig>", "exec"), orig_ns)
except Exception as e:
    print(json.dumps({"error": f"Orijinal kaynak kod yürütülemedi: {e}", "results": []}))
    sys.exit(0)

# 2. Kullanıcı ve RL test birimlerini birleştir
user_units, _ = _extract_test_units(test_code, "user", entry_point)
rl_units, _ = _extract_test_units(rl_test_code, "rl", entry_point)
all_units = user_units + rl_units

# 3. Orijinal kod üzerinde geçen (baseline-passing) testleri filtrele
passing_units = []
max_baseline_steps = 5000
for unit in all_units:
    try:
        st = _run_unit(orig_ns, unit, entry_point, step_limit=200000)
        if st > max_baseline_steps:
            max_baseline_steps = st
        passing_units.append(unit)
    except BaseException:
        # Orijinal kodda zaten geçmeyen test mutant öldürücü olarak kullanılmaz
        pass

mutant_step_limit = max(60000, max_baseline_steps * 6)

# 4. Her mutantı değerlendir
results = []
for m in mutants:
    m_id = m["id"]
    m_code = m["code"]
    t0 = time.perf_counter()
    try:
        compiled_m = compile(m_code, f"<mutant_{m_id}>", "exec")
    except SyntaxError:
        dur = round((time.perf_counter() - t0) * 1000, 3)
        results.append({
            "id": m_id,
            "status": "compile_error",
            "killed_by": None,
            "duration_ms": dur,
        })
        continue

    if not passing_units:
        dur = round((time.perf_counter() - t0) * 1000, 3)
        results.append({
            "id": m_id,
            "status": "survived",
            "killed_by": None,
            "duration_ms": dur,
        })
        continue

    mut_ns = {"__name__": "__autotest_mut__"}
    status = "survived"
    killed_by = None
    try:
        exec(compiled_m, mut_ns)
        for unit in passing_units:
            try:
                _run_unit(mut_ns, unit, entry_point, step_limit=mutant_step_limit)
            except _MutantTimeoutError:
                status = "timeout"
                killed_by = f"Zaman Aşımı ({unit['name']})"
                break
            except Exception:
                status = "killed"
                killed_by = unit["name"]
                break
    except Exception:
        status = "killed"
        killed_by = "Modül Yükleme Hatası"

    dur = round((time.perf_counter() - t0) * 1000, 3)
    results.append({
        "id": m_id,
        "status": status,
        "killed_by": killed_by,
        "duration_ms": dur,
    })

print(json.dumps({"error": None, "results": results}))
''')


class MutationService:
    """User Story-5: AST Mutant Üretimi ve Mutasyon Skoru (Mutation Score) Servisi."""

    @classmethod
    def run(
        cls,
        source_code: str,
        test_code: str,
        rl_test_code: str,
        entry_point: str,
        max_mutants: int = 25,
        timeout_sec: float = 10.0,
    ) -> MutationSummary:
        t0 = time.perf_counter()
        candidates = ASTMutantGenerator.generate(source_code, max_mutants=max_mutants)
        if not candidates:
            return MutationSummary(
                mutation_score=0.0,
                total_mutants=0,
                execution_time_ms=round((time.perf_counter() - t0) * 1000, 2),
            )

        mutant_payloads = [
            {"id": f"M{idx}", "code": cand.code}
            for idx, cand in enumerate(candidates, start=1)
        ]

        payload = {
            "source_code": source_code,
            "test_code": test_code or "",
            "rl_test_code": rl_test_code or "",
            "entry_point": entry_point,
            "mutants": mutant_payloads,
        }

        eval_map: Dict[str, Dict[str, Any]] = {}
        try:
            proc = subprocess.run(
                [sys.executable, "-I", "-c", _MUTATION_RUNNER],
                input=json.dumps(payload),
                capture_output=True,
                text=True,
                timeout=timeout_sec,
            )
            if proc.returncode == 0 and proc.stdout.strip():
                out = json.loads(proc.stdout.strip().splitlines()[-1])
                for item in out.get("results", []):
                    eval_map[item["id"]] = item
        except (subprocess.TimeoutExpired, Exception):
            # Zaman aşımı olursa değerlendirilemeyenleri timeout olarak işaretle
            pass

        details: List[MutantDetail] = []
        op_counts: Dict[str, Dict[str, int]] = {}
        killed = 0
        survived = 0
        timed_out = 0
        compile_err = 0

        for idx, cand in enumerate(candidates, start=1):
            m_id = f"M{idx}"
            ev = eval_map.get(m_id)
            if ev is None:
                status = "timeout"
                killed_by = "Süre Sınırı"
                dur = 0.0
            else:
                status = ev.get("status", "survived")
                killed_by = ev.get("killed_by")
                dur = float(ev.get("duration_ms", 0.0))

            if status == "killed":
                killed += 1
            elif status == "timeout":
                timed_out += 1
            elif status == "compile_error":
                compile_err += 1
            else:
                survived += 1

            bucket = op_counts.setdefault(
                cand.operator, {"total": 0, "killed": 0, "survived": 0, "timeout": 0}
            )
            if status != "compile_error":
                bucket["total"] += 1
                if status == "killed":
                    bucket["killed"] += 1
                elif status == "timeout":
                    bucket["timeout"] += 1
                else:
                    bucket["survived"] += 1

            details.append(
                MutantDetail(
                    id=m_id,
                    operator=cand.operator,
                    operator_label=OPERATOR_LABELS.get(cand.operator, cand.operator),
                    line=cand.line,
                    original=cand.original,
                    mutated=cand.mutated,
                    status=status,
                    killed_by=killed_by,
                    duration_ms=dur,
                )
            )

        valid_total = killed + survived + timed_out
        mutation_score = (
            round(((killed + timed_out) / valid_total) * 100.0, 2)
            if valid_total > 0
            else 0.0
        )

        operators: List[OperatorMutationStat] = []
        for op_code, stats in op_counts.items():
            op_tot = stats["total"]
            op_score = (
                round(((stats["killed"] + stats["timeout"]) / op_tot) * 100.0, 2)
                if op_tot > 0
                else 0.0
            )
            operators.append(
                OperatorMutationStat(
                    operator=op_code,
                    label=OPERATOR_LABELS.get(op_code, op_code),
                    total=op_tot,
                    killed=stats["killed"],
                    survived=stats["survived"],
                    timeout=stats["timeout"],
                    score=op_score,
                )
            )

        operators.sort(key=lambda o: (-o.total, o.operator))

        return MutationSummary(
            mutation_score=mutation_score,
            total_mutants=valid_total,
            killed_mutants=killed,
            survived_mutants=survived,
            timeout_mutants=timed_out,
            compile_error_mutants=compile_err,
            execution_time_ms=round((time.perf_counter() - t0) * 1000, 2),
            operators=operators,
            mutants=details,
        )
