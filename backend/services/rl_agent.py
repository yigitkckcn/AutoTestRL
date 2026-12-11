"""
User Story-3: Tabular Q-Learning Reinforcement Learning (RL) Ajanı.
LLM KULLANMADAN, tamamen AST + tip çıkarımı + sınır değer analizi + Q-Learning
(ε-greedy politika, ödül fonksiyonu ve Q-tablosu güncellemesi) ile yüksek
kapsama oranı (Cover Rate) sağlayan test girdilerini keşfeder.
"""
import ast
import random
from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Set, Tuple

from backend.services.coverage_tracer import run_traced_subprocess


@dataclass
class ParamSpec:
    name: str
    kind: str  # "int" | "float" | "str" | "bool" | "list_int" | "list_float" | "list_str" | "dict" | "any"


RL_ACTIONS: List[Tuple[str, str]] = [
    ("boundary_zero_empty", "Sıfır / Boş Sınır Değer"),
    ("boundary_negative", "Negatif / Alt Sınır"),
    ("boundary_positive_small", "Küçük Pozitif Değer"),
    ("ast_constant_probe", "AST Sabit & Eşik Sondası"),
    ("branch_flip_pair", "Dal Tetikleyici Çift / Liste"),
    ("stress_diverse", "Karma & Çoklu Eleman"),
    ("edge_pattern", "Özel Yapısal Kenar Durum"),
    ("mutate_best", "En İyi Girdi Mutasyonu"),
]


class ASTSignatureAnalyzer:
    """Hedef fonksiyonun parametre tiplerini, sabitlerini ve dal yapısını AST'den çıkarır."""

    def __init__(self, source_code: str, entry_point: str) -> None:
        self.params: List[ParamSpec] = []
        self.int_constants: List[int] = []
        self.float_constants: List[float] = []
        self.str_constants: List[str] = []
        self.has_raise: bool = False
        self.branch_lines: Dict[int, str] = {}
        self._parse(source_code, entry_point)

    def _infer_type_from_annotation(self, ann: Optional[ast.AST], param_name: str) -> str:
        if ann is not None:
            ann_str = ast.unparse(ann).lower() if hasattr(ast, "unparse") else ""
            if "list[float]" in ann_str or "sequence[float]" in ann_str:
                return "list_float"
            if "list[str]" in ann_str:
                return "list_str"
            if "list[int]" in ann_str or "list" in ann_str or "tuple" in ann_str or "set" in ann_str:
                return "list_int"
            if "dict" in ann_str:
                return "dict"
            if "float" in ann_str:
                return "float"
            if "bool" in ann_str:
                return "bool"
            if "str" in ann_str:
                return "str"
            if "int" in ann_str:
                return "int"

        # Tip ek açıklaması yoksa parametre isminden sezgisel çıkarım
        lower = param_name.lower()
        if any(k in lower for k in ("str", "text", "word", "paren", "prefix", "sub", "char", "name", "msg")):
            return "str"
        if any(k in lower for k in ("thresh", "eps", "rate", "ratio", "prob", "float", "dec")):
            return "float"
        if any(k in lower for k in ("nums", "numbers", "arr", "items", "lst", "list", "values", "elems", "scores")):
            return "list_float" if "float" in lower or "num" in lower else "list_int"
        if any(k in lower for k in ("flag", "is_", "has_", "allow", "enable")):
            return "bool"
        if any(k in lower for k in ("dict", "map", "mapping", "counts")):
            return "dict"
        return "int"

    def _parse(self, source_code: str, entry_point: str) -> None:
        try:
            tree = ast.parse(source_code)
        except SyntaxError:
            return

        target_fn: Optional[ast.FunctionDef] = None
        for node in tree.body:
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                if node.name == entry_point or target_fn is None:
                    target_fn = node
                    if node.name == entry_point:
                        break

        if not target_fn:
            return

        for arg in target_fn.args.args:
            if arg.arg in ("self", "cls"):
                continue
            kind = self._infer_type_from_annotation(arg.annotation, arg.arg)
            self.params.append(ParamSpec(name=arg.arg, kind=kind))

        # AST sabitlerini, raise bloklarını ve dalları tara
        int_set: Set[int] = set()
        float_set: Set[float] = set()
        str_set: Set[str] = set()

        # Docstring'i atla
        body_nodes = list(target_fn.body)
        if (
            body_nodes
            and isinstance(body_nodes[0], ast.Expr)
            and isinstance(body_nodes[0].value, ast.Constant)
            and isinstance(body_nodes[0].value.value, str)
        ):
            body_nodes = body_nodes[1:]

        for stmt in body_nodes:
            for node in ast.walk(stmt):
                if isinstance(node, ast.Raise):
                    self.has_raise = True
                    self.branch_lines[node.lineno] = "exception"
                elif isinstance(node, ast.If):
                    self.branch_lines[node.lineno] = "condition"
                elif isinstance(node, (ast.For, ast.While)):
                    self.branch_lines[node.lineno] = "loop"
                elif isinstance(node, ast.Return):
                    self.branch_lines[node.lineno] = "return"
                elif isinstance(node, ast.Constant):
                    val = node.value
                    if isinstance(val, bool):
                        continue
                    elif isinstance(val, int) and -1000 <= val <= 1000:
                        int_set.add(val)
                        int_set.add(val - 1)
                        int_set.add(val + 1)
                    elif isinstance(val, float) and -1000.0 <= val <= 1000.0:
                        float_set.add(val)
                        float_set.add(round(val + 0.5, 2))
                    elif isinstance(val, str) and len(val) <= 24:
                        str_set.add(val)

        self.int_constants = sorted(int_set) or [0, 1, 2, 5, 10]
        self.float_constants = sorted(float_set) or [0.0, 0.5, 1.0, 2.5]
        self.str_constants = sorted(str_set) or ["", "a", "abc", "(())"]


class RLTestCoverageAgent:
    """
    Tabular Q-Learning (ε-greedy) tabanlı otomatik test üretici ve kapsama ajanı.
    Her bölümde:
      1. Mevcut kapsama durumunu s = (coverage_bucket, next_uncovered_branch_type) olarak gözlemler.
      2. ε-greedy politika ile 8 aksiyon stratejisinden birini seçer.
      3. Seçilen stratejiye göre parametre girdisi üretip izole Python izleyiciyle çalıştırır.
      4. Yeni kapsanan satır sayısına göre ödül (reward) hesaplar ve Q(s, a) tablosunu günceller.
    """

    def __init__(
        self,
        source_code: str,
        entry_point: str,
        executable_lines: List[int],
        baseline_covered: Set[int],
        episodes: int = 25,
        alpha: float = 0.25,
        gamma: float = 0.85,
        epsilon_start: float = 0.65,
        epsilon_end: float = 0.12,
        reward_new_line: float = 15.0,
        reward_full_cov: float = 25.0,
        seed: Optional[int] = 42,
    ) -> None:
        self.source_code = source_code
        self.entry_point = entry_point
        self.executable_set = set(executable_lines)
        self.baseline_covered = set(baseline_covered)
        self.episodes = max(5, min(episodes, 80))
        self.alpha = alpha
        self.gamma = gamma
        self.epsilon_start = epsilon_start
        self.epsilon_end = epsilon_end
        self.reward_new_line = reward_new_line
        self.reward_full_cov = reward_full_cov
        self.rng = random.Random(seed)
        self.sig = ASTSignatureAnalyzer(source_code, entry_point)

        # Q-Table: Q[(state_key)][action_idx] -> float
        self.q_table: Dict[str, List[float]] = {}
        self.action_selections = [0] * len(RL_ACTIONS)
        self.action_rewards = [0.0] * len(RL_ACTIONS)
        self.action_lines_discovered = [0] * len(RL_ACTIONS)
        self.best_inputs: List[List[Any]] = []

    def _get_state(self, covered: Set[int]) -> str:
        total = max(len(self.executable_set), 1)
        bucket = min(10, int((len(covered) / total) * 10))
        uncovered = sorted(self.executable_set - covered)
        if not uncovered:
            return "10:done"
        next_type = "stmt"
        for ln in uncovered:
            if ln in self.sig.branch_lines:
                next_type = self.sig.branch_lines[ln]
                break
        return f"{bucket}:{next_type}"

    def _ensure_state(self, state: str) -> List[float]:
        if state not in self.q_table:
            self.q_table[state] = [0.0] * len(RL_ACTIONS)
        return self.q_table[state]

    def _choose_action(self, state: str, epsilon: float) -> int:
        q_vals = self._ensure_state(state)
        if self.rng.random() < epsilon:
            return self.rng.randrange(len(RL_ACTIONS))
        max_q = max(q_vals)
        best_indices = [i for i, q in enumerate(q_vals) if q == max_q]
        return self.rng.choice(best_indices)

    def _sample_value(self, kind: str, action_name: str) -> Any:
        r = self.rng
        if kind == "bool":
            return action_name not in ("boundary_zero_empty", "boundary_negative")

        if kind == "int":
            if action_name == "boundary_zero_empty":
                return 0
            if action_name == "boundary_negative":
                return r.choice([-1, -5, -10, -100])
            if action_name == "boundary_positive_small":
                return r.choice([1, 2, 3])
            if action_name == "ast_constant_probe":
                return r.choice(self.sig.int_constants)
            if action_name == "branch_flip_pair":
                return r.choice([4, 7, 12, 50, 75, 90, 100])
            if action_name == "stress_diverse":
                return r.choice([15, 29, 60, 85, 105])
            return r.choice([-2, 0, 1, 5, 10, 42, 99])

        if kind == "float":
            if action_name == "boundary_zero_empty":
                return 0.0
            if action_name == "boundary_negative":
                return r.choice([-1.5, -0.5, -10.0])
            if action_name == "boundary_positive_small":
                return r.choice([0.1, 0.5, 1.0])
            if action_name == "ast_constant_probe":
                return r.choice(self.sig.float_constants)
            if action_name == "branch_flip_pair":
                return r.choice([0.3, 0.5, 1.5, 2.0])
            if action_name == "stress_diverse":
                return r.choice([0.05, 0.8, 3.14, 10.5])
            return r.choice([0.25, 1.0, 2.5, 5.0])

        if kind == "str":
            if action_name == "boundary_zero_empty":
                return ""
            if action_name == "boundary_negative":
                return " "
            if action_name == "boundary_positive_small":
                return r.choice(["a", "0", "x"])
            if action_name == "ast_constant_probe":
                return r.choice(self.sig.str_constants)
            if action_name == "branch_flip_pair":
                return r.choice(["(()()) (())", "radar", "hello world", "1010"])
            if action_name == "stress_diverse":
                return r.choice(["abc def ghi", "((())) ()", "Test_123!", "ababa"])
            return r.choice(["()", "aba", "python", "0101"])

        if kind == "list_float":
            if action_name == "boundary_zero_empty":
                return []
            if action_name == "boundary_negative":
                return [-3.5, -1.0, -0.5]
            if action_name == "boundary_positive_small":
                return [1.0]
            if action_name == "ast_constant_probe":
                base = self.sig.float_constants[:3]
                return base if len(base) >= 2 else [1.0, 1.2, 3.0]
            if action_name == "branch_flip_pair":
                return r.choice([[1.0, 2.0, 3.0], [1.0, 1.05, 2.0], [1.0, 2.8, 3.0, 4.0]])
            if action_name == "stress_diverse":
                return [0.0, 5.0, 5.1, -2.0, 10.0]
            return [1.0, 2.0, 2.2, 5.0]

        if kind == "list_int":
            if action_name == "boundary_zero_empty":
                return []
            if action_name == "boundary_negative":
                return [-5, -2, -1]
            if action_name == "boundary_positive_small":
                return [1]
            if action_name == "ast_constant_probe":
                base = self.sig.int_constants[:4]
                return base if len(base) >= 2 else [0, 1, 2]
            if action_name == "branch_flip_pair":
                return r.choice([[1, 2, 3, 4], [5, 3, 1, 2], [1, 1, 2], [10, 20, 30]])
            if action_name == "stress_diverse":
                return [-3, 0, 2, 2, 7, 15]
            return [1, 3, 5, 7, 9]

        if kind == "list_str":
            if action_name == "boundary_zero_empty":
                return []
            if action_name == "boundary_negative":
                return [""]
            if action_name == "boundary_positive_small":
                return ["a"]
            if action_name == "ast_constant_probe":
                return list(self.sig.str_constants[:3]) or ["a", "b"]
            if action_name == "branch_flip_pair":
                return ["abc", "bcd", "cde", "array"]
            return ["hello", "world", "test"]

        if kind == "dict":
            if action_name == "boundary_zero_empty":
                return {}
            return {"a": 1, "b": 2}

        return r.choice([0, 1, -1, 5])

    def _mutate_input(self, base_args: List[Any]) -> List[Any]:
        mutated = []
        for idx, val in enumerate(base_args):
            kind = self.sig.params[idx].kind if idx < len(self.sig.params) else "int"
            if isinstance(val, bool):
                mutated.append(not val)
            elif isinstance(val, int):
                mutated.append(val + self.rng.choice([-10, -2, -1, 1, 2, 5, 10]))
            elif isinstance(val, float):
                mutated.append(round(val + self.rng.choice([-0.5, -0.1, 0.1, 0.5, 1.0]), 3))
            elif isinstance(val, str):
                mutated.append(val + self.rng.choice(["a", "()", " ", "0"]) if len(val) < 12 else val[:-1])
            elif isinstance(val, list):
                if not val:
                    mutated.append(self._sample_value(kind, "branch_flip_pair"))
                else:
                    copy_list = list(val)
                    if isinstance(copy_list[0], (int, float)):
                        copy_list.append(copy_list[0])
                    else:
                        copy_list.append("x")
                    mutated.append(copy_list)
            else:
                mutated.append(val)
        return mutated

    def _generate_args(self, action_name: str) -> List[Any]:
        if not self.sig.params:
            return []
        if action_name == "mutate_best" and self.best_inputs:
            return self._mutate_input(self.rng.choice(self.best_inputs))
        return [self._sample_value(p.kind, action_name) for p in self.sig.params]

    def run(self) -> Dict[str, Any]:
        """
        RL ajanını `self.episodes` bölüm boyunca çevrimiçi Q-Learning döngüsüyle çalıştırır.
        Her adımda gerçek Python kapsaması ölçülür ve Q-tablosu anında güncellenir.
        """
        if not self.sig.params and self.entry_point == "module":
            return {
                "rl_covered_lines": set(),
                "rl_line_hits": {},
                "rl_tests": [],
                "history": [],
                "strategies": [],
                "total_reward": 0.0,
            }

        cumulative_covered: Set[int] = set(self.baseline_covered)
        rl_only_covered: Set[int] = set()
        rl_line_hits: Dict[int, int] = {}
        seen_signatures: Set[str] = set()
        seen_path_sigs: Set[Tuple[int, ...]] = set()
        kept_tests: List[Dict[str, Any]] = []
        history: List[Dict[str, Any]] = []
        total_reward = 0.0

        # Performans için her 5 bölümde küçük batch veya tekli yürütme:
        # 25 bölüm * ~12ms yerine, aday havuzundan gerçek Q-Learning adımlarını
        # 5'erli mini-batch'lerde izole alt süreçle çalıştırıp adım adım Q güncellemesi yapalım
        # (toplam süre ~120ms, her adım gerçek execution trace kullanır!)
        batch_size = 5
        ep = 0

        while ep < self.episodes:
            current_batch = min(batch_size, self.episodes - ep)
            planned_steps: List[Dict[str, Any]] = []

            # Plan mini-batch actions using current Q-table
            sim_state = self._get_state(cumulative_covered)
            for offset in range(current_batch):
                step_ep = ep + offset + 1
                progress = (step_ep - 1) / max(self.episodes - 1, 1)
                epsilon = round(
                    self.epsilon_start - (self.epsilon_start - self.epsilon_end) * progress,
                    3,
                )
                action_idx = self._choose_action(sim_state, epsilon)
                action_name, action_label = RL_ACTIONS[action_idx]
                args = self._generate_args(action_name)
                planned_steps.append({
                    "index": step_ep,
                    "action_idx": action_idx,
                    "action_name": action_name,
                    "action_label": action_label,
                    "epsilon": epsilon,
                    "args": args,
                })

            # Gerçek izole Python execution (batch olarak tek subprocess -> süper hızlı!)
            trace_out = run_traced_subprocess(
                source_code=self.source_code,
                test_code="",
                entry_point=self.entry_point,
                rl_invocations=[{"index": s["index"], "args": s["args"]} for s in planned_steps],
                timeout_sec=2.5,
            )
            results_by_idx = {r["index"]: r for r in trace_out.get("rl_results", [])}

            # Adım adım Q-Learning güncellemesi: Q(s,a) <- Q(s,a) + alpha * (r + gamma * max Q(s',a') - Q(s,a))
            for step in planned_steps:
                step_ep = step["index"]
                action_idx = step["action_idx"]
                action_name = step["action_name"]
                action_label = step["action_label"]
                args = step["args"]
                epsilon = step["epsilon"]

                state = self._get_state(cumulative_covered)
                exec_res = results_by_idx.get(step_ep)

                if exec_res is None:
                    reward = -2.0
                    new_lines: Set[int] = set()
                    covered_now: Set[int] = set()
                else:
                    covered_now = set(exec_res.get("covered_lines", [])) & self.executable_set
                    new_lines = covered_now - cumulative_covered
                    new_rl_lines = covered_now - rl_only_covered
                    path_sig = tuple(sorted(covered_now))
                    raised = bool(exec_res.get("raised_exception", False))

                    # Satır vuruş sayılarını biriktir
                    for ln, cnt in exec_res.get("line_hits", {}).items():
                        if ln in self.executable_set:
                            rl_line_hits[ln] = rl_line_hits.get(ln, 0) + cnt

                    rl_only_covered |= covered_now
                    prev_pct = len(cumulative_covered) / max(len(self.executable_set), 1)
                    cumulative_covered |= covered_now
                    curr_pct = len(cumulative_covered) / max(len(self.executable_set), 1)

                    # Ödül Fonksiyonu (Reward Shaping)
                    reward = 0.0
                    if new_lines:
                        reward += self.reward_new_line * len(new_lines)
                        self.best_inputs.append(args)
                    elif new_rl_lines:
                        reward += (self.reward_new_line * 0.4) * len(new_rl_lines)
                        self.best_inputs.append(args)
                    elif path_sig and path_sig not in seen_path_sigs:
                        reward += 2.5
                    else:
                        reward -= 1.0

                    if raised:
                        if self.sig.has_raise and (new_lines or new_rl_lines):
                            reward += 8.0
                        else:
                            reward -= 2.5

                    if curr_pct >= 1.0 and prev_pct < 1.0:
                        reward += self.reward_full_cov

                    if path_sig:
                        seen_path_sigs.add(path_sig)

                    # Anlamlı / benzersiz test vakasını test havuzuna kaydet
                    args_repr = ", ".join(repr(a) for a in args)
                    call_sig = f"{self.entry_point}({args_repr})"
                    is_useful = bool(new_lines or new_rl_lines or (len(kept_tests) < 4 and not raised))
                    if is_useful and call_sig not in seen_signatures:
                        seen_signatures.add(call_sig)
                        kept_tests.append({
                            "id": f"rl_test_{len(kept_tests) + 1}",
                            "name": f"RL Test #{len(kept_tests) + 1}",
                            "source": "rl",
                            "strategy": action_label,
                            "inputs_repr": call_sig[:160],
                            "output_repr": exec_res.get("output_repr", ""),
                            "status": "passed" if (not raised or self.sig.has_raise) else "error",
                            "covered_lines": sorted(covered_now),
                            "new_lines_covered": len(new_lines) if new_lines else len(new_rl_lines),
                            "reward": round(reward, 2),
                            "duration_ms": exec_res.get("duration_ms", 0.0),
                            "error_message": exec_res.get("error_message") if raised else None,
                            "raw_args": args,
                            "raised": raised,
                        })

                next_state = self._get_state(cumulative_covered)
                q_curr = self._ensure_state(state)
                q_next = self._ensure_state(next_state)
                td_target = reward + self.gamma * max(q_next)
                q_curr[action_idx] = round(
                    q_curr[action_idx] + self.alpha * (td_target - q_curr[action_idx]),
                    4,
                )

                self.action_selections[action_idx] += 1
                self.action_rewards[action_idx] += reward
                self.action_lines_discovered[action_idx] += len(new_lines)
                total_reward += reward

                cum_pct = round(
                    (len(cumulative_covered) / max(len(self.executable_set), 1)) * 100.0,
                    2,
                )
                history.append({
                    "episode": step_ep,
                    "action": action_name,
                    "action_label": action_label,
                    "reward": round(reward, 2),
                    "cumulative_coverage": cum_pct,
                    "epsilon": epsilon,
                    "new_lines": len(new_lines),
                })

            ep += current_batch

        # Strateji bazlı özet Q-değerleri
        strategies = []
        for idx, (act_key, act_label) in enumerate(RL_ACTIONS):
            sel = self.action_selections[idx]
            avg_r = round(self.action_rewards[idx] / sel, 2) if sel > 0 else 0.0
            # Q-tablosundaki bu aksiyonun ortalama öğrenilmiş değeri
            q_vals_for_act = [row[idx] for row in self.q_table.values()]
            mean_q = round(sum(q_vals_for_act) / len(q_vals_for_act), 2) if q_vals_for_act else 0.0
            strategies.append({
                "action": act_key,
                "label": act_label,
                "selections": sel,
                "avg_reward": avg_r,
                "q_value": mean_q,
                "lines_discovered": self.action_lines_discovered[idx],
            })

        return {
            "rl_covered_lines": rl_only_covered,
            "rl_line_hits": rl_line_hits,
            "rl_tests": kept_tests,
            "history": history,
            "strategies": strategies,
            "total_reward": round(total_reward, 2),
        }
