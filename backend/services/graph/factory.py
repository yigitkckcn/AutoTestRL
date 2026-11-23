"""
Graf Üretici Fabrikası
Tasarım Kalıbı: Factory Pattern
"""
from typing import Literal
from .base import BaseGraphGenerator
from .ast_generator import ASTGraphGenerator
from .cfg_generator import CFGGraphGenerator


class GraphGeneratorFactory:
    """Graf Üretim Fabrikası (Factory Pattern)"""

    @staticmethod
    def get_generator(graph_type: Literal["cfg", "ast"] = "cfg") -> BaseGraphGenerator:
        """
        İstenen graf tipine uygun somut strateji nesnesini döner.
        """
        if graph_type == "ast":
            return ASTGraphGenerator()
        elif graph_type == "cfg":
            return CFGGraphGenerator()
        else:
            raise ValueError(f"Bilinmeyen graf tipi: {graph_type}. Geçerli tipler: 'cfg', 'ast'")
