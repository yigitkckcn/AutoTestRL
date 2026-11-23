"""
Kod Metrikleri Servisi (Radon & Halstead)
User Story-2 altyapısı
"""
import ast
from typing import Dict, Any
import radon.raw as radon_raw
import radon.metrics as radon_metrics
import radon.complexity as radon_cc
from backend.models.metric import RadonMetrics, HalsteadMetrics, CodeMetricsResponse
from backend.services.graph.cfg_generator import CFGGraphGenerator


class MetricService:
    """Radon ve Halstead metriklerini hesaplayan servis"""

    @classmethod
    def analyze_code(cls, code: str) -> CodeMetricsResponse:
        # 1. Radon Raw Metrikleri (LOC, LLOC, SLOC, Comments, Blank)
        raw_res = radon_raw.analyze(code)
        loc = raw_res.loc
        lloc = raw_res.lloc
        sloc = raw_res.sloc
        comments = raw_res.comments
        multi = raw_res.multi
        blank = raw_res.blank

        # 2. Radon Cyclomatic Complexity & Maintainability Index
        cc_blocks = radon_cc.cc_visit(code)
        cc_val = max([b.complexity for b in cc_blocks]) if cc_blocks else 1
        cc_rank = radon_cc.cc_rank(cc_val)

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
            single_comments=raw_res.single_comments if hasattr(raw_res, "single_comments") else 0
        )

        # 3. Halstead Metrikleri
        try:
            h_res = radon_metrics.h_visit(code)
            total = getattr(h_res, "total", h_res)
            halstead_dto = HalsteadMetrics(
                h1=getattr(total, "h1", 0),
                h2=getattr(total, "h2", 0),
                N1=getattr(total, "N1", 0),
                N2=getattr(total, "N2", 0),
                vocabulary=getattr(total, "vocabulary", 0),
                length=getattr(total, "length", 0),
                calculated_length=round(getattr(total, "calculated_length", 0.0), 2),
                volume=round(getattr(total, "volume", 0.0), 2),
                difficulty=round(getattr(total, "difficulty", 0.0), 2),
                effort=round(getattr(total, "effort", 0.0), 2),
                time=round(getattr(total, "time", 0.0), 2),
                bugs=round(getattr(total, "bugs", 0.0), 4)
            )
        except Exception:
            halstead_dto = HalsteadMetrics()

        # 4. Custom CFG Karmaşıklığı
        cfg_gen = CFGGraphGenerator()
        cfg_data = cfg_gen.generate(code)

        return CodeMetricsResponse(
            loc=loc,
            lloc=lloc,
            sloc=sloc,
            comments=comments,
            blank=blank,
            cyclomatic_complexity=cc_val,
            cyclomatic_complexity_rank=cc_rank,
            maintainability_index=round(mi_val, 2),
            maintainability_rank=mi_rank,
            halstead=halstead_dto,
            radon_raw=radon_raw_dto,
            cfg_complexity=cfg_data.cyclomatic_complexity,
            metadata={
                "code_quality": "High" if mi_val > 65 else "Medium" if mi_val > 40 else "Low",
                "risk_level": "Low" if cc_val <= 5 else "Medium" if cc_val <= 10 else "High",
                "decision_nodes": cfg_data.metadata.get("decision_nodes", 0),
                "independent_paths": cfg_data.cyclomatic_complexity
            }
        )
