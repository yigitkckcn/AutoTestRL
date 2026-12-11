"""
FastAPI Ana Uygulama Giriş Noktası
AutoTest-RL: Otomatik TestCase ve Kod Graf Analizörü
"""
import os
from pathlib import Path
from typing import Optional
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from backend.config import ConfigManager
from backend.controllers.dataset_controller import router as dataset_router
from backend.controllers.graph_controller import router as graph_router
from backend.controllers.metric_controller import router as metric_router
from backend.controllers.coverage_controller import router as coverage_router
from backend.controllers.quality_controller import router as quality_router
from backend.controllers.batch_controller import router as batch_router
from backend.services.dataset_service import DatasetService
from backend.services.graph.factory import GraphGeneratorFactory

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

# Temel API Yönlendiricileri
app.include_router(dataset_router, prefix="/api")
app.include_router(graph_router, prefix="/api")
app.include_router(metric_router, prefix="/api")
app.include_router(coverage_router, prefix="/api")
app.include_router(quality_router, prefix="/api")
app.include_router(batch_router, prefix="/api")


@app.get("/api/health")
def health_check():
    """Sistem sağlık kontrolü"""
    return {
        "status": "healthy",
        "app": config.app_name,
        "version": config.version,
        "story": "Story 1-6: CFG/AST, Metrics, RL Cover Rate, Test Count, Mutation Score, Execution Time, Compilation Rate & Batch Test Module Implemented"
    }


# Frontend ile doğrudan uyumlu yardımcı uç noktalar
class AnalyzeCodeRequest(BaseModel):
    code: str = Field(..., min_length=1)
    mode: str = Field(default="cfg")
    direction: str = Field(default="TB")


@app.get("/api/tasks")
def list_tasks():
    """Tüm 164 HumanEval görevini frontend için zenginleştirilmiş formatta döner"""
    ds = DatasetService()
    tasks = ds.repository.get_all_raw_tasks()
    result = []
    for t in tasks:
        task_num = t.task_number
        diff = "Kolay" if task_num < 40 else "Orta" if task_num < 100 else "Zor"
        result.append({
            "task_id": t.task_id,
            "entry_point": t.entry_point,
            "prompt": t.prompt,
            "canonical_solution": t.canonical_solution,
            "test": t.test,
            "full_code": t.full_code,
            "docstring": ds._extract_docstring_preview(t.prompt),
            "complexity": 2,
            "difficulty": diff,
            "loc": len(t.full_code.splitlines())
        })
    return result


@app.get("/api/tasks/{task_id:path}")
def get_task(task_id: str):
    """Tek bir HumanEval görevini döner"""
    ds = DatasetService()
    t = ds.get_task_by_id(task_id)
    if not t:
        raise HTTPException(status_code=404, detail=f"Task {task_id} not found")

    task_num = t.task_number
    diff = "Kolay" if task_num < 40 else "Orta" if task_num < 100 else "Zor"
    return {
        "task_id": t.task_id,
        "entry_point": t.entry_point,
        "prompt": t.prompt,
        "canonical_solution": t.canonical_solution,
        "test": t.test,
        "full_code": t.full_code,
        "docstring": ds._extract_docstring_preview(t.prompt),
        "complexity": 2,
        "difficulty": diff,
        "loc": len(t.full_code.splitlines())
    }


@app.post("/api/graph/analyze")
def analyze_code_graph(req: AnalyzeCodeRequest):
    """Kod analizi yaparak React Flow uyumlu düğüm ve kenarları üretir"""
    gen = GraphGeneratorFactory.get_generator("ast" if req.mode == "ast" else "cfg")
    graph_data = gen.generate(req.code)

    rf_nodes = []
    for n in graph_data.nodes:
        node_t = "decision" if n.node_type == "condition" else n.node_type
        snippet = n.code_snippet or ""
        statements = [line.strip() for line in snippet.splitlines() if line.strip()] if node_t == "statement" else None
        node_data_payload = {
            "label": n.label,
            "nodeType": node_t,
            "code": snippet,
            "lineStart": n.line_start or 1,
            "lineEnd": n.line_end or (n.line_start or 1),
            "astType": n.properties.get("ast_type", ""),
            "isExit": node_t == "exit",
        }
        if statements:
            node_data_payload["statements"] = statements
        if "depth" in n.properties:
            node_data_payload["astDepth"] = n.properties["depth"]
        if node_t == "ast":
            node_data_payload["astValue"] = n.label

        rf_nodes.append({
            "id": n.id,
            "type": node_t,
            "data": node_data_payload,
            "position": {"x": 0, "y": 0}
        })

    rf_edges = []
    for e in graph_data.edges:
        branch_type = (
            "true" if e.label == "True"
            else "false" if e.label == "False"
            else "loop" if "loop" in e.edge_type
            else "normal"
        )
        rf_edges.append({
            "id": e.id,
            "source": e.source,
            "target": e.target,
            "type": "custom",
            "label": e.label,
            "data": {
                "branchType": branch_type,
                "label": e.label
            }
        })

    return {
        "nodes": rf_nodes,
        "edges": rf_edges,
        "metrics": {
            "cyclomaticComplexity": graph_data.cyclomatic_complexity,
            "nodesCount": graph_data.total_nodes,
            "edgesCount": graph_data.total_edges,
            "loc": len(req.code.splitlines()),
            "sloc": len([l for l in req.code.splitlines() if l.strip() and not l.strip().startswith("#")]),
            "decisionCount": graph_data.metadata.get("decision_nodes", 0),
            "loopCount": len([n for n in graph_data.nodes if n.node_type == "loop"]),
            "functionCount": 1
        }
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
