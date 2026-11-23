"""
Uygulama Konfigürasyonu
Tasarım Kalıbı: Singleton Pattern
"""
from pathlib import Path
from typing import Optional
from pydantic import BaseModel, ConfigDict


class AppConfig(BaseModel):
    """Singleton konfigürasyon sınıfı"""
    model_config = ConfigDict(arbitrary_types_allowed=True)

    app_name: str = "AutoTest-RL: Otomatik TestCase ve Graf Analizörü"
    version: str = "1.0.0"
    debug: bool = True
    host: str = "0.0.0.0"
    port: int = 8000

    # Dizin yolları
    base_dir: Path = Path(__file__).resolve().parent.parent
    data_dir: Path = Path(__file__).resolve().parent.parent / "data"
    humaneval_file: Path = Path(__file__).resolve().parent.parent / "data" / "humaneval.jsonl"
    frontend_dist_dir: Path = Path(__file__).resolve().parent.parent / "frontend" / "dist"



class ConfigManager:
    """Singleton Konfigürasyon Yöneticisi"""
    _instance: Optional[AppConfig] = None

    @classmethod
    def get_config(cls) -> AppConfig:
        if cls._instance is None:
            cls._instance = AppConfig()
        return cls._instance


def get_config() -> AppConfig:
    """Modül düzeyinde konfigürasyon erişim fonksiyonu."""
    return ConfigManager.get_config()

