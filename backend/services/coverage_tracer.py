"""
Güvenli Python Yürütme ve Satır Kapsama (Line Coverage) İzleyici.
Standart `sys.settrace` ve bytecode `co_lines()` kullanarak yürütülebilir satırları
ve kapsama oranını dışa bağımlılık olmadan, izole alt süreçte (timeout korumalı) ölçer.
"""
import ast
import json
import subprocess
import sys
import textwrap
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Set, Tuple


SOURCE_FILENAME = "<target_source>"


def extract_executable_lines(source_code: str) -> Tuple[List[int], List[Dict[str, Any]]]:
    """
    Python bytecode `co_lines()` ve AST kullanarak kesin yürütülebilir satırları
    ve fonksiyon satır aralıklarını çıkarır.
    """
    try:
        tree = ast.parse(source_code, filename=SOURCE_FILENAME)
        code_obj = compile(tree, SOURCE_FILENAME, "exec")
    except SyntaxError:
        return [], []

    # Fonksiyon satır aralıklarını ve docstring satırlarını topla
    docstring_lines: Set[int] = set()
    functions: List[Dict[str, Any]] = []

    def mark_docstring(body: List[ast.stmt]) -> None:
        if (
            body
            and isinstance(body[0], ast.Expr)
            and isinstance(body[0].value, ast.Constant)
            and isinstance(body[0].value.value, str)
        ):
            start = body[0].lineno
            end = getattr(body[0], "end_lineno", start) or start
            for ln in range(start, end + 1):
                docstring_lines.add(ln)

    mark_docstring(tree.body)
    for node in ast.walk(tree):
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            mark_docstring(node.body)
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            end_ln = getattr(node, "end_lineno", node.lineno) or node.lineno
            functions.append({
                "name": node.name,
                "line_start": node.lineno,
                "line_end": end_ln,
            })

    # Bytecode'daki tüm gerçek yürütülebilir satırları topla
    exec_lines: Set[int] = set()

    def collect_code_lines(co: Any) -> None:
        for _, _, line in co.co_lines():
            if line is not None and line > 0:
                exec_lines.add(line)
        for const in co.co_consts:
            if hasattr(const, "co_lines"):
                collect_code_lines(const)

    collect_code_lines(code_obj)

    # Docstring satırlarını ve salt `from typing import ...` / `def ...:` tanım satırlarını ayıkla;
    # ancak en azından fonksiyon gövdeleri veya modül ifadeleri kalsın.
    fn_body_lines: Set[int] = set()
    for fn in functions:
        # def satırı dışındaki gövde yürütülebilir satırları
        for ln in exec_lines:
            if fn["line_start"] < ln <= fn["line_end"] and ln not in docstring_lines:
                fn_body_lines.add(ln)

    if fn_body_lines:
        final_lines = sorted(fn_body_lines)
    else:
        final_lines = sorted(ln for ln in exec_lines if ln not in docstring_lines)

    functions.sort(key=lambda f: f["line_start"])
    return final_lines, functions


def detect_entry_point(source_code: str, preferred: Optional[str] = None) -> str:
    """Kaynak koddaki hedef fonksiyon adını belirler."""
    try:
        tree = ast.parse(source_code)
    except SyntaxError:
        return preferred or "module"

    funcs = [
        node.name
        for node in tree.body
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef))
    ]
    if preferred and preferred in funcs:
        return preferred
    if funcs:
        return funcs[0]
    return preferred or "module"


@dataclass
class TracedExecutionResult:
    """İzole süreçte çalıştırılan kullanıcı testlerinin kapsama sonucu."""
    line_hits: Dict[int, int] = field(default_factory=dict)
    test_cases: List[Dict[str, Any]] = field(default_factory=list)
    warnings: List[str] = field(default_factory=list)


# Alt süreçte çalıştırılacak izole Python izleyici betiği
_SUBPROCESS_RUNNER = textwrap.dedent(r'''
import ast
import json
import sys
import time
import traceback

payload = json.loads(sys.stdin.read())
source_code = payload["source_code"]
test_code = payload.get("test_code", "")
entry_point = payload.get("entry_point", "")
rl_invocations = payload.get("rl_invocations", [])

SOURCE_FILE = "<target_source>"
line_hits = {}

def make_tracer(hit_dict):
    def tracer(frame, event, arg):
        if event == "line" and frame.f_code.co_filename == SOURCE_FILE:
            ln = frame.f_lineno
            hit_dict[ln] = hit_dict.get(ln, 0) + 1
        return tracer
    return tracer

namespace = {"__name__": "__autotest__"}
warnings = []
user_tests = []
rl_results = []

# 1. Kaynak kodu derle ve yükle
try:
    src_compiled = compile(source_code, SOURCE_FILE, "exec")
    exec(src_compiled, namespace)
except Exception as e:
    print(json.dumps({
        "error": f"Kaynak kod yüklenemedi: {type(e).__name__}: {e}",
        "line_hits": {},
        "user_tests": [],
        "rl_results": [],
        "warnings": [f"Kaynak kod hatası: {e}"],
    }))
    sys.exit(0)

# 2. Kullanıcı test kodunu çalıştır (HumanEval check(candidate), def test_*, veya assert'ler)
if test_code and test_code.strip():
    try:
        test_tree = ast.parse(test_code, filename="<user_test>")
    except SyntaxError as e:
        warnings.append(f"Test kodu sözdizimi hatası (Satır {e.lineno}): {e.msg}")
        test_tree = None

    if test_tree is not None:
        # Ayrı ayrı assert ifadelerini tespit et (HumanEval check(candidate) dahil)
        has_check_fn = any(
            isinstance(n, ast.FunctionDef) and n.name == "check" for n in test_tree.body
        )
        test_fns = [
            n.name for n in test_tree.body
            if isinstance(n, ast.FunctionDef) and n.name.startswith("test")
        ]

        if has_check_fn and entry_point in namespace:
            # HumanEval check(candidate) içindeki her assert'i ayrı test vakası olarak koş
            check_node = next(
                n for n in test_tree.body
                if isinstance(n, ast.FunctionDef) and n.name == "check"
            )
            # Önce check dışındaki yardımcı tanımları çalıştır
            helper_body = [n for n in test_tree.body if n is not check_node]
            if helper_body:
                try:
                    mod_helper = ast.Module(body=helper_body, type_ignores=[])
                    exec(compile(mod_helper, "<user_test>", "exec"), namespace)
                except Exception as e:
                    warnings.append(f"Test yardımcı kodu hatası: {e}")

            candidate = namespace[entry_point]
            check_ns = dict(namespace)
            check_ns["candidate"] = candidate

            assert_idx = 0
            for stmt in check_node.body:
                local_hits = {}
                t0 = time.perf_counter()
                stmt_src = ast.unparse(stmt) if hasattr(ast, "unparse") else f"statement_{assert_idx + 1}"
                is_assert = isinstance(stmt, ast.Assert)
                if is_assert:
                    assert_idx += 1
                try:
                    stmt_mod = ast.Module(body=[stmt], type_ignores=[])
                    sys.settrace(make_tracer(local_hits))
                    try:
                        exec(compile(stmt_mod, "<user_test>", "exec"), check_ns)
                    finally:
                        sys.settrace(None)
                    dur = round((time.perf_counter() - t0) * 1000, 3)
                    for k, v in local_hits.items():
                        line_hits[k] = line_hits.get(k, 0) + v
                    if is_assert or local_hits:
                        user_tests.append({
                            "id": f"user_assert_{assert_idx or len(user_tests) + 1}",
                            "name": f"Kullanıcı Test #{assert_idx or len(user_tests) + 1}",
                            "inputs_repr": stmt_src[:140],
                            "output_repr": "Assertion geçti",
                            "status": "passed",
                            "covered_lines": sorted(local_hits.keys()),
                            "duration_ms": dur,
                            "error_message": None,
                        })
                except AssertionError as e:
                    dur = round((time.perf_counter() - t0) * 1000, 3)
                    for k, v in local_hits.items():
                        line_hits[k] = line_hits.get(k, 0) + v
                    user_tests.append({
                        "id": f"user_assert_{assert_idx or len(user_tests) + 1}",
                        "name": f"Kullanıcı Test #{assert_idx or len(user_tests) + 1}",
                        "inputs_repr": stmt_src[:140],
                        "output_repr": "Assertion başarısız",
                        "status": "failed",
                        "covered_lines": sorted(local_hits.keys()),
                        "duration_ms": dur,
                        "error_message": str(e) or "AssertionError",
                    })
                except Exception as e:
                    dur = round((time.perf_counter() - t0) * 1000, 3)
                    for k, v in local_hits.items():
                        line_hits[k] = line_hits.get(k, 0) + v
                    user_tests.append({
                        "id": f"user_assert_{assert_idx or len(user_tests) + 1}",
                        "name": f"Kullanıcı Test #{assert_idx or len(user_tests) + 1}",
                        "inputs_repr": stmt_src[:140],
                        "output_repr": type(e).__name__,
                        "status": "error",
                        "covered_lines": sorted(local_hits.keys()),
                        "duration_ms": dur,
                        "error_message": f"{type(e).__name__}: {e}",
                    })
        elif test_fns:
            # Standart def test_*() fonksiyonlarını ayrı ayrı çalıştır
            try:
                exec(compile(test_tree, "<user_test>", "exec"), namespace)
            except Exception as e:
                warnings.append(f"Test dosyası yükleme hatası: {e}")

            for fn_name in test_fns:
                if fn_name not in namespace:
                    continue
                local_hits = {}
                t0 = time.perf_counter()
                try:
                    sys.settrace(make_tracer(local_hits))
                    try:
                        namespace[fn_name]()
                    finally:
                        sys.settrace(None)
                    dur = round((time.perf_counter() - t0) * 1000, 3)
                    for k, v in local_hits.items():
                        line_hits[k] = line_hits.get(k, 0) + v
                    user_tests.append({
                        "id": f"user_{fn_name}",
                        "name": fn_name,
                        "inputs_repr": f"{fn_name}()",
                        "output_repr": "Geçti",
                        "status": "passed",
                        "covered_lines": sorted(local_hits.keys()),
                        "duration_ms": dur,
                        "error_message": None,
                    })
                except AssertionError as e:
                    dur = round((time.perf_counter() - t0) * 1000, 3)
                    for k, v in local_hits.items():
                        line_hits[k] = line_hits.get(k, 0) + v
                    user_tests.append({
                        "id": f"user_{fn_name}",
                        "name": fn_name,
                        "inputs_repr": f"{fn_name}()",
                        "output_repr": "Başarısız",
                        "status": "failed",
                        "covered_lines": sorted(local_hits.keys()),
                        "duration_ms": dur,
                        "error_message": str(e) or "AssertionError",
                    })
                except Exception as e:
                    dur = round((time.perf_counter() - t0) * 1000, 3)
                    for k, v in local_hits.items():
                        line_hits[k] = line_hits.get(k, 0) + v
                    user_tests.append({
                        "id": f"user_{fn_name}",
                        "name": fn_name,
                        "inputs_repr": f"{fn_name}()",
                        "output_repr": type(e).__name__,
                        "status": "error",
                        "covered_lines": sorted(local_hits.keys()),
                        "duration_ms": dur,
                        "error_message": f"{type(e).__name__}: {e}",
                    })
        else:
            # Üst düzey ifadeler / assert listesi
            idx = 0
            for stmt in test_tree.body:
                local_hits = {}
                t0 = time.perf_counter()
                stmt_src = ast.unparse(stmt) if hasattr(ast, "unparse") else f"stmt_{idx + 1}"
                is_assert = isinstance(stmt, ast.Assert)
                if is_assert:
                    idx += 1
                try:
                    stmt_mod = ast.Module(body=[stmt], type_ignores=[])
                    sys.settrace(make_tracer(local_hits))
                    try:
                        exec(compile(stmt_mod, "<user_test>", "exec"), namespace)
                    finally:
                        sys.settrace(None)
                    dur = round((time.perf_counter() - t0) * 1000, 3)
                    for k, v in local_hits.items():
                        line_hits[k] = line_hits.get(k, 0) + v
                    if is_assert or local_hits:
                        user_tests.append({
                            "id": f"user_stmt_{idx or len(user_tests) + 1}",
                            "name": f"Test İfadesi #{idx or len(user_tests) + 1}",
                            "inputs_repr": stmt_src[:140],
                            "output_repr": "Geçti",
                            "status": "passed",
                            "covered_lines": sorted(local_hits.keys()),
                            "duration_ms": dur,
                            "error_message": None,
                        })
                except AssertionError as e:
                    dur = round((time.perf_counter() - t0) * 1000, 3)
                    for k, v in local_hits.items():
                        line_hits[k] = line_hits.get(k, 0) + v
                    user_tests.append({
                        "id": f"user_stmt_{idx or len(user_tests) + 1}",
                        "name": f"Test İfadesi #{idx or len(user_tests) + 1}",
                        "inputs_repr": stmt_src[:140],
                        "output_repr": "Başarısız",
                        "status": "failed",
                        "covered_lines": sorted(local_hits.keys()),
                        "duration_ms": dur,
                        "error_message": str(e) or "AssertionError",
                    })
                except Exception as e:
                    dur = round((time.perf_counter() - t0) * 1000, 3)
                    for k, v in local_hits.items():
                        line_hits[k] = line_hits.get(k, 0) + v
                    user_tests.append({
                        "id": f"user_stmt_{idx or len(user_tests) + 1}",
                        "name": f"Test İfadesi #{idx or len(user_tests) + 1}",
                        "inputs_repr": stmt_src[:140],
                        "output_repr": type(e).__name__,
                        "status": "error",
                        "covered_lines": sorted(local_hits.keys()),
                        "duration_ms": dur,
                        "error_message": f"{type(e).__name__}: {e}",
                    })

# 3. Toplu RL girdi çağrılarını izle (tek alt süreçte çok hızlı yürütme)
target_fn = namespace.get(entry_point)
if callable(target_fn) and rl_invocations:
    for item in rl_invocations:
        args = item.get("args", [])
        local_hits = {}
        t0 = time.perf_counter()
        try:
            sys.settrace(make_tracer(local_hits))
            try:
                res = target_fn(*args)
            finally:
                sys.settrace(None)
            dur = round((time.perf_counter() - t0) * 1000, 3)
            out_str = repr(res)
            if len(out_str) > 90:
                out_str = out_str[:87] + "..."
            rl_results.append({
                "index": item["index"],
                "status": "passed",
                "output_repr": out_str,
                "covered_lines": sorted(local_hits.keys()),
                "line_hits": local_hits,
                "duration_ms": dur,
                "raised_exception": False,
                "error_message": None,
            })
        except Exception as e:
            dur = round((time.perf_counter() - t0) * 1000, 3)
            rl_results.append({
                "index": item["index"],
                "status": "error",
                "output_repr": f"raises {type(e).__name__}",
                "covered_lines": sorted(local_hits.keys()),
                "line_hits": local_hits,
                "duration_ms": dur,
                "raised_exception": True,
                "error_message": f"{type(e).__name__}: {e}",
            })

print(json.dumps({
    "error": None,
    "line_hits": line_hits,
    "user_tests": user_tests,
    "rl_results": rl_results,
    "warnings": warnings,
}))
''')


def run_traced_subprocess(
    source_code: str,
    test_code: str = "",
    entry_point: str = "",
    rl_invocations: Optional[List[Dict[str, Any]]] = None,
    timeout_sec: float = 3.0,
) -> Dict[str, Any]:
    """
    Kaynak kodu, test kodunu ve/veya RL çağrılarını timeout korumalı alt süreçte çalıştırır.
    """
    payload = {
        "source_code": source_code,
        "test_code": test_code,
        "entry_point": entry_point,
        "rl_invocations": rl_invocations or [],
    }
    try:
        proc = subprocess.run(
            [sys.executable, "-I", "-c", _SUBPROCESS_RUNNER],
            input=json.dumps(payload),
            capture_output=True,
            text=True,
            timeout=timeout_sec,
        )
        if proc.returncode != 0 or not proc.stdout.strip():
            err_msg = (proc.stderr or "Alt süreç yürütme hatası").strip()[:240]
            return {
                "error": err_msg,
                "line_hits": {},
                "user_tests": [],
                "rl_results": [],
                "warnings": [err_msg],
            }
        data = json.loads(proc.stdout.strip().splitlines()[-1])
        # JSON anahtarları str gelir; satır numaralarını int'e çevir
        data["line_hits"] = {int(k): int(v) for k, v in data.get("line_hits", {}).items()}
        for item in data.get("rl_results", []):
            item["line_hits"] = {int(k): int(v) for k, v in item.get("line_hits", {}).items()}
        return data
    except subprocess.TimeoutExpired:
        return {
            "error": "Yürütme zaman aşımına uğradı (sonsuz döngü koruması).",
            "line_hits": {},
            "user_tests": [],
            "rl_results": [],
            "warnings": ["Kod yürütmesi zaman aşımı sınırını (3 sn) aştı."],
        }
    except Exception as e:
        return {
            "error": str(e),
            "line_hits": {},
            "user_tests": [],
            "rl_results": [],
            "warnings": [str(e)],
        }
