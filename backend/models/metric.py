"""Kod Metrik Modelleri (Radon, Halstead, McCabe)."""

from typing import Optional, Dict, Any
from pydantic import BaseModel, Field


class HalsteadMetrics(BaseModel):
    """Halstead Karmaşıklık Metrikleri"""

    h1: int = Field(default=0, description="Farklı operatör sayısı (distinct operators)")
    h2: int = Field(default=0, description="Farklı operand sayısı (distinct operands)")
    N1: int = Field(default=0, description="Toplam operatör sayısı")
    N2: int = Field(default=0, description="Toplam operand sayısı")
    vocabulary: int = Field(default=0, description="Halstead kelime dağarcığı: h1 + h2")
    length: int = Field(default=0, description="Halstead program uzunluğu: N1 + N2")
    calculated_length: float = Field(default=0.0, description="Hesaplanan uzunluk")
    volume: float = Field(default=0.0, description="Halstead hacmi")
    difficulty: float = Field(default=0.0, description="Halstead zorluk derecesi")
    effort: float = Field(default=0.0, description="Halstead çaba metriği")
    time: float = Field(default=0.0, description="Gereken süre (saniye)")
    bugs: float = Field(default=0.0, description="Tahmini hata sayısı")


class RadonMetrics(BaseModel):
    """Radon Ham Kod Satır Metrikleri"""

    loc: int = Field(default=0, description="Toplam satır sayısı (Lines of Code)")
    lloc: int = Field(default=0, description="Mantıksal satır sayısı (Logical LOC)")
    sloc: int = Field(default=0, description="Kaynak kod satır sayısı (Source LOC)")
    comments: int = Field(default=0, description="Yorum satırı sayısı")
    multi: int = Field(default=0, description="Çok satırlı string/yorum sayısı")
    blank: int = Field(default=0, description="Boş satır sayısı")
    single_comments: int = Field(default=0, description="Tek satırlı yorum sayısı")


class CodeMetricsResponse(BaseModel):
    """Kod Metrikleri Analiz Yanıtı"""

    loc: int = Field(default=0, description="Lines of Code")
    lloc: int = Field(default=0, description="Logical LOC")
    sloc: int = Field(default=0, description="Source LOC")
    comments: int = Field(default=0, description="Yorum satırı sayısı")
    blank: int = Field(default=0, description="Boş satır sayısı")
    cyclomatic_complexity: int = Field(
        default=1, description="Radon McCabe döngüsel karmaşıklığı"
    )
    cyclomatic_complexity_rank: str = Field(
        default="A", description="Radon karmaşıklık derecesi (A-F)"
    )
    maintainability_index: float = Field(
        default=100.0, description="Bakım Yapılabilirlik İndeksi (0-100)"
    )
    maintainability_rank: str = Field(
        default="A", description="Bakım indeksi derecesi (A-C)"
    )
    halstead: HalsteadMetrics = Field(default_factory=HalsteadMetrics)
    radon_raw: Optional[RadonMetrics] = None
    cfg_complexity: Optional[int] = Field(
        default=None, description="Custom CFG tabanlı döngüsel karmaşıklık: E - N + 2"
    )
    metadata: Dict[str, Any] = Field(default_factory=dict)


class MetricAnalysisRequest(BaseModel):
    """Metrik Analiz İsteği"""

    code: str = Field(..., min_length=1, description="Analiz edilecek Python kaynak kodu")
