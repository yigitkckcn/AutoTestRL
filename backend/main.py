"""
FastAPI Ana Uygulama Giriş Noktası
AutoTest-RL: Otomatik TestCase ve Kod Graf Analizörü
"""
import os
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

from backend.config import ConfigManager
from backend.controllers.dataset_controller import router as dataset_router
from backend.controllers.graph_controller import router as graph_router
from backend.controllers.metric_controller import router as metric_router

config = ConfigManager.get_config()

app = FastAPI(
    title=config.app_name,
    version=config.version,
    description="Yazılım Sınama Projesi - Reinforcement Learning ile Otomatik TestCase Hazırlama (Story 1 & Story 2 API)",
    docs_url="/docs",
    redoc_url="/redoc"
)

# CORS yapılandırması
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# API Yönlendiricileri
app.include_router(dataset_router, prefix="/api")
app.include_router(graph_router, prefix="/api")
app.include_router(metric_router, prefix="/api")


@app.get("/api/health")
def health_check():
    """Sistem sağlık kontrolü"""
    return {
        "status": "healthy",
        "app": config.app_name,
        "version": config.version,
        "story": "Story 1: Code Graph (AST & CFG) Implemented"
    }


# Frontend derlenmiş ise statik dosyaları sun
dist_dir = config.frontend_dist_dir
if dist_dir.exists() and (dist_dir / "index.html").exists():
    app.mount("/assets", StaticFiles(directory=dist_dir / "assets"), name="assets")

    @app.get("/{full_path:path}")
    def serve_frontend(full_path: str):
        # API yollarını engelleme
        if full_path.startswith("api/") or full_path.startswith("docs") or full_path.startswith("openapi.json"):
            return None
        file_path = dist_dir / full_path
        if file_path.exists() and file_path.is_file():
            return FileResponse(file_path)
        return FileResponse(dist_dir / "index.html")
