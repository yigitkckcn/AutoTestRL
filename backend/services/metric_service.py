"""
Kod Metrikleri Servisi (Radon & Halstead).
User Story-2 Kapsamı: En az 10 adet metrik, Kiviyat & Blok Histogram motoru.
"""
import ast
from typing import Dict, Any, List
import radon.raw as radon_raw
import radon.metrics as radon_metrics
import radon.complexity as radon_cc
from backend.models.metric import (
    RadonMetrics,
    HalsteadMetrics,
    CodeMetricsResponse,
    MetricItem,
    KiviyatMetric,
)
from backend.services.graph.cfg_generator import CFGGraphGenerator


class MetricService:
    """Radon, Halstead ve CFG tabanlı kapsamlı kod metrikleri hesaplama servisi"""

    @classmethod
    def analyze_code(cls, code: str) -> CodeMetricsResponse:
        # 1. Radon Raw Satır Metrikleri
        try:
            raw_res = radon_raw.analyze(code)
            loc = raw_res.loc
            lloc = raw_res.lloc
            sloc = raw_res.sloc
            comments = raw_res.comments
            multi = raw_res.multi
            blank = raw_res.blank
            single_comments = getattr(raw_res, "single_comments", comments)
        except Exception:
            code_lines = code.splitlines()
            loc = len(code_lines)
            blank = len([l for l in code_lines if not l.strip()])
            comments = len([l for l in code_lines if l.strip().startswith("#")])
            sloc = loc - blank - comments
            lloc = sloc
            multi = 0
            single_comments = comments

        # Yorum oranı: % = comments / (sloc + comments) * 100
        effective_lines = sloc + comments
        comment_ratio = round((comments / effective_lines * 100), 2) if effective_lines > 0 else 0.0

        # 2. Radon Cyclomatic Complexity (CC)
        complexity_histogram = {"A": 0, "B": 0, "C": 0, "D": 0, "E": 0, "F": 0}
        try:
            cc_blocks = radon_cc.cc_visit(code)
            if cc_blocks:
                cc_val = max(b.complexity for b in cc_blocks)
                for b in cc_blocks:
                    rank = radon_cc.cc_rank(b.complexity)
                    complexity_histogram[rank] = complexity_histogram.get(rank, 0) + 1
            else:
                cc_val = 1
                complexity_histogram["A"] = 1
            cc_rank = radon_cc.cc_rank(cc_val)
        except Exception:
            cc_val = 1
            cc_rank = "A"
            complexity_histogram["A"] = 1

        # 3. Maintainability Index (MI)
        try:
            mi_val = radon_metrics.mi_visit(code, multi=True)
            mi_rank = radon_metrics.mi_rank(mi_val)
        except Exception:
            mi_val = 100.0
            mi_rank = "A"

        radon_raw_dto = RadonMetrics(
            loc=loc,
            lloc=lloc,
            sloc=sloc,
            comments=comments,
            multi=multi,
            blank=blank,
            single_comments=single_comments,
        )

        # 4. Halstead Metrikleri
        try:
            h_res = radon_metrics.h_visit(code)
            total = getattr(h_res, "total", h_res)
            h1 = getattr(total, "h1", 0)
            h2 = getattr(total, "h2", 0)
            N1 = getattr(total, "N1", 0)
            N2 = getattr(total, "N2", 0)
            vocabulary = getattr(total, "vocabulary", h1 + h2)
            length = getattr(total, "length", N1 + N2)
            calc_len = round(getattr(total, "calculated_length", 0.0), 2)
            volume = round(getattr(total, "volume", 0.0), 2)
            difficulty = round(getattr(total, "difficulty", 0.0), 2)
            effort = round(getattr(total, "effort", 0.0), 2)
            calc_time = round(getattr(total, "time", 0.0), 2)
            bugs = round(getattr(total, "bugs", 0.0), 4)

            halstead_dto = HalsteadMetrics(
                h1=h1,
                h2=h2,
                N1=N1,
                N2=N2,
                vocabulary=vocabulary,
                length=length,
                calculated_length=calc_len,
                volume=volume,
                difficulty=difficulty,
                effort=effort,
                time=calc_time,
                bugs=bugs,
            )
        except Exception:
            halstead_dto = HalsteadMetrics()

        # 5. AST & CFG Ek Analizleri
        decision_count = 0
        loop_count = 0
        function_count = 0
        try:
            tree = ast.parse(code)
            for node in ast.walk(tree):
                if isinstance(node, (ast.If, ast.IfExp)):
                    decision_count += 1
                elif isinstance(node, (ast.For, ast.While)):
                    loop_count += 1
                elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                    function_count += 1
        except Exception:
            pass

        function_count = max(1, function_count)

        cfg_gen = CFGGraphGenerator()
        cfg_data = cfg_gen.generate(code)

        # 6. Kiviyat (Radar) Normalleştirilmiş Metrikleri (0-100 ölçeğinde)
        # İdeal bir kodda: Yüksek Bakım, Düşük Karmaşıklık, Yeterli Yorum, Dengeli Hacim
        kiviyat_mi = min(100.0, max(0.0, mi_val))
        kiviyat_cc = max(0.0, min(100.0, 100.0 - (cc_val - 1) * 10))
        kiviyat_comment = min(100.0, comment_ratio * 3.3)  # %30 yorum = 100 puan
        kiviyat_diff = max(0.0, min(100.0, 100.0 - (halstead_dto.difficulty * 4)))
        kiviyat_structure = max(0.0, min(100.0, 100.0 - (loop_count * 15 + decision_count * 10)))

        kiviyat_data = [
            KiviyatMetric(axis="Bakım İndeksi (MI)", value=round(kiviyat_mi, 1), raw_value=f"{mi_val:.1f} ({mi_rank})", ideal=85.0),
            KiviyatMetric(axis="Basitlik (100 - CC)", value=round(kiviyat_cc, 1), raw_value=f"V(G)={cc_val}", ideal=80.0),
            KiviyatMetric(axis="Yorum Yoğunluğu", value=round(kiviyat_comment, 1), raw_value=f"%{comment_ratio:.1f}", ideal=70.0),
            KiviyatMetric(axis="Anlaşılabilirlik", value=round(kiviyat_diff, 1), raw_value=f"Zorluk={halstead_dto.difficulty}", ideal=75.0),
            KiviyatMetric(axis="Kontrol Akışı Dengesi", value=round(kiviyat_structure, 1), raw_value=f"{decision_count} Karar, {loop_count} Döngü", ideal=80.0),
        ]

        # 7. 15+ Tekil Metrik Kartı (UI ve Raporlama için)
        metric_items = [
            # Satır metrikleri
            MetricItem(id="loc", name="Lines of Code (LOC)", value=loc, unit="satır", description="Toplam fiziksel kod satırı sayısı", category="lines", status="normal"),
            MetricItem(id="sloc", name="Source LOC (SLOC)", value=sloc, unit="satır", description="Boşluk ve yorumlar hariç gerçek kod satırı", category="lines", status="normal"),
            MetricItem(id="lloc", name="Logical LOC (LLOC)", value=lloc, unit="ifade", description="Yürütülebilir mantıksal ifade sayısı", category="lines", status="normal"),
            MetricItem(id="comments", name="Yorum Satırları", value=comments, unit="satır", description="Kod içi dokümantasyon ve açıklama satırları", category="lines", status="good" if comments > 0 else "warning"),
            MetricItem(id="comment_ratio", name="Yorum Oranı", value=comment_ratio, unit="%", description="Toplam kodun belgelendirme yüzdesi", category="lines", status="good" if comment_ratio >= 15 else "warning"),

            # Karmaşıklık metrikleri
            MetricItem(id="cc", name="Cyclomatic Complexity", value=cc_val, unit=f"({cc_rank})", description="McCabe bağımsız yürütme yolu sayısı", category="complexity", status="good" if cc_val <= 5 else "warning" if cc_val <= 10 else "danger"),
            MetricItem(id="cfg_cc", name="CFG Döngüsel Karmaşıklık", value=cfg_data.cyclomatic_complexity, unit=f"E={cfg_data.total_edges}, N={cfg_data.total_nodes}", description="Çizge formülü: V(G) = E - N + 2", category="complexity", status="good" if cfg_data.cyclomatic_complexity <= 5 else "warning"),
            MetricItem(id="decisions", name="Karar Noktaları", value=decision_count, unit="adet", description="If, Elif ve koşullu dallanma sayısı", category="complexity", status="normal"),
            MetricItem(id="loops", name="Döngü Sayısı", value=loop_count, unit="adet", description="For ve While döngü blokları", category="complexity", status="normal"),

            # Bakım metrikleri
            MetricItem(id="mi", name="Maintainability Index", value=round(mi_val, 2), unit=f"/ 100 ({mi_rank})", description="Yazılım bakım yapılabilirlik indisi (SEI/Radon)", category="maintainability", status="good" if mi_val >= 65 else "warning" if mi_val >= 40 else "danger"),

            # Halstead metrikleri
            MetricItem(id="h_volume", name="Halstead Hacmi (V)", value=halstead_dto.volume, unit="bit", description="Programın bilgi teorisindeki depolama boyutu", category="halstead", status="normal"),
            MetricItem(id="h_difficulty", name="Halstead Zorluğu (D)", value=halstead_dto.difficulty, unit="", description="Kodun yazılma ve anlaşılma zorluğu", category="halstead", status="good" if halstead_dto.difficulty <= 15 else "warning"),
            MetricItem(id="h_effort", name="Halstead Çabası (E)", value=round(halstead_dto.effort, 1), unit="adım", description="Kodu geliştirmek için zihinsel efor", category="halstead", status="normal"),
            MetricItem(id="h_time", name="Tahmini Süre (T)", value=round(halstead_dto.time, 1), unit="sn", description="Halstead formülüne göre gereken programlama süresi", category="halstead", status="normal"),
            MetricItem(id="h_bugs", name="Tahmini Hata Sayısı (B)", value=halstead_dto.bugs, unit="hata", description="Geliştirme sırasında ortaya çıkması muhtemel hata adedi", category="halstead", status="good" if halstead_dto.bugs < 0.1 else "warning"),
            MetricItem(id="h_vocab", name="Program Kelime Dağarcığı", value=halstead_dto.vocabulary, unit="sembol", description="Tekil operatör ve operandların toplamı (η1 + η2)", category="halstead", status="normal"),
        ]

        return CodeMetricsResponse(
            loc=loc,
            lloc=lloc,
            sloc=sloc,
            comments=comments,
            blank=blank,
            comment_ratio=comment_ratio,
            cyclomatic_complexity=cc_val,
            cyclomatic_complexity_rank=cc_rank,
            cfg_complexity=cfg_data.cyclomatic_complexity,
            decision_count=decision_count,
            loop_count=loop_count,
            function_count=function_count,
            maintainability_index=round(mi_val, 2),
            maintainability_rank=mi_rank,
            halstead=halstead_dto,
            radon_raw=radon_raw_dto,
            kiviyat_data=kiviyat_data,
            complexity_histogram=complexity_histogram,
            metric_items=metric_items,
            metadata={
                "code_quality": "Yüksek (Temiz Kod)" if mi_val > 65 else "Orta (Refaktör Önerilir)" if mi_val > 40 else "Düşük (Riskli)",
                "risk_level": "Düşük" if cc_val <= 5 else "Orta" if cc_val <= 10 else "Yüksek",
                "total_metrics_count": len(metric_items),
                "sonar_qube_ready": True,
                "source_monitor_ready": True,
            },
        )
