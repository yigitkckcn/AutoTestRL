"""
Kod Metrik Modelleri (Radon, Halstead, McCabe).
User Story-2 Kapsamı: En az 10 adet metrik, Kiviyat & Blok Histogram analizi.
"""

from typing import Optional, Dict, Any, List
from pydantic import BaseModel, Field


class HalsteadMetrics(BaseModel):
    """Halstead Karmaşıklık ve Yazılım Bilimi Metrikleri"""

    h1: int = Field(default=0, description="Farklı operatör sayısı (distinct operators: η1)")
    h2: int = Field(default=0, description="Farklı operand sayısı (distinct operands: η2)")
    N1: int = Field(default=0, description="Toplam operatör sayısı (total operators: N1)")
    N2: int = Field(default=0, description="Toplam operand sayısı (total operands: N2)")
    vocabulary: int = Field(default=0, description="Program kelime dağarcığı (η = η1 + η2)")
    length: int = Field(default=0, description="Program uzunluğu (N = N1 + N2)")
    calculated_length: float = Field(default=0.0, description="Hesaplanan uzunluk (N^)")
    volume: float = Field(default=0.0, description="Program hacmi (V = N * log2(η))")
    difficulty: float = Field(default=0.0, description="Zorluk derecesi (D = (η1 / 2) * (N2 / η2))")
    effort: float = Field(default=0.0, description="Gereken çaba (E = D * V)")
    time: float = Field(default=0.0, description="Tahmini programlama süresi saniye (T = E / 18)")
    bugs: float = Field(default=0.0, description="Tahmini hata sayısı (B = V / 3000)")


class RadonMetrics(BaseModel):
    """Radon Ham Kod Satır Metrikleri"""

    loc: int = Field(default=0, description="Toplam satır sayısı (Lines of Code)")
    lloc: int = Field(default=0, description="Mantıksal satır sayısı (Logical LOC)")
    sloc: int = Field(default=0, description="Kaynak kod satır sayısı (Source LOC)")
    comments: int = Field(default=0, description="Yorum satırı sayısı")
    multi: int = Field(default=0, description="Çok satırlı string/yorum sayısı")
    blank: int = Field(default=0, description="Boş satır sayısı")
    single_comments: int = Field(default=0, description="Tek satırlı yorum sayısı")


class MetricItem(BaseModel):
    """Tekil metrik gösterim kartı"""
    id: str
    name: str
    value: Any
    unit: str = ""
    description: str
    category: str  # 'lines', 'complexity', 'maintainability', 'halstead'
    status: str = "normal"  # 'good', 'warning', 'danger', 'normal'


class KiviyatMetric(BaseModel):
    """Kiviyat (Radar) grafiği veri noktası (0-100 normalleştirilmiş)"""
    axis: str
    value: float
    raw_value: Any
    ideal: float = 80.0


class CodeMetricsResponse(BaseModel):
    """Kod Metrikleri Analiz Yanıtı (En az 10 metrik + Kiviyat & Blok Histogram)"""

    # 1. Satır Metrikleri
    loc: int = Field(default=0, description="Lines of Code")
    lloc: int = Field(default=0, description="Logical LOC")
    sloc: int = Field(default=0, description="Source LOC")
    comments: int = Field(default=0, description="Yorum satırı sayısı")
    blank: int = Field(default=0, description="Boş satır sayısı")
    comment_ratio: float = Field(default=0.0, description="Yorum Satırı Oranı (%)")

    # 2. Karmaşıklık Metrikleri (McCabe & Radon CC)
    cyclomatic_complexity: int = Field(default=1, description="Radon McCabe döngüsel karmaşıklığı")
    cyclomatic_complexity_rank: str = Field(default="A", description="Radon karmaşıklık derecesi (A-F)")
    cfg_complexity: Optional[int] = Field(default=None, description="Custom CFG tabanlı karmaşıklık: E - N + 2")
    decision_count: int = Field(default=0, description="Karar noktası sayısı")
    loop_count: int = Field(default=0, description="Döngü sayısı")
    function_count: int = Field(default=1, description="Fonksiyon sayısı")

    # 3. Bakım Yapılabilirlik Metrikleri (MI)
    maintainability_index: float = Field(default=100.0, description="Bakım Yapılabilirlik İndeksi (0-100)")
    maintainability_rank: str = Field(default="A", description="Bakım indeksi derecesi (A-C)")

    # 4. Halstead Metrikleri
    halstead: HalsteadMetrics = Field(default_factory=HalsteadMetrics)
    radon_raw: Optional[RadonMetrics] = None

    # 5. Görselleştirme Destek Verileri (Kiviyat & Histogram)
    kiviyat_data: List[KiviyatMetric] = Field(default_factory=list, description="Kiviyat Radar Grafiği Metrikleri")
    complexity_histogram: Dict[str, int] = Field(default_factory=dict, description="Blok Karmaşıklık Dağılımı (A-F)")
    metric_items: List[MetricItem] = Field(default_factory=list, description="Listelenmiş 15+ Metrik Kartı")

    metadata: Dict[str, Any] = Field(default_factory=dict)


class MetricAnalysisRequest(BaseModel):
    """Metrik Analiz İsteği"""
    code: str = Field(..., min_length=1, description="Analiz edilecek Python kaynak kodu")
