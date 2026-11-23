"""Graf Üretici Soyut Taban Sınıfı (Strategy Pattern)."""

from abc import ABC, abstractmethod
from typing import Any
from backend.models.graph import GraphData


class BaseGraphGenerator(ABC):
    """Graf üretim stratejileri için soyut taban sınıf."""

    @abstractmethod
    def generate(self, code: str, **kwargs: Any) -> GraphData:
        """Verilen Python kaynak kodunu ayrıştırarak GraphData üretir.

        Args:
            code: Python kaynak kodu.
            **kwargs: Ek yapılandırma seçenekleri (function_name, simplify vb.).

        Returns:
            GraphData: Düğümler, kenarlar ve metrikleri içeren graf nesnesi.
        """
        pass
