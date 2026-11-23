"""
Graf Denetleyicisi (Graph Controller)
User Story-1 API Uç Noktaları
"""
import textwrap
from typing import Literal, Optional
from fastapi import APIRouter, HTTPException, Query
from backend.models.graph import GraphData, GraphRequest
from backend.services.graph.factory import GraphGeneratorFactory
from backend.services.dataset_service import DatasetService

router = APIRouter(prefix="/graph", tags=["Graph Analysis"])
dataset_service = DatasetService()


@router.post("/generate", response_model=GraphData)
def generate_graph(request: GraphRequest):
    """
    Verilen Python kodundan seçilen tipte (CFG veya AST) graf üretir.
    """
    if not request.code or not request.code.strip():
        raise HTTPException(status_code=400, detail="Kaynak kod boş olamaz.")

    try:
        generator = GraphGeneratorFactory.get_generator(request.graph_type)
        graph_data = generator.generate(
            code=request.code,
            function_name=request.function_name
        )
        return graph_data
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Graf oluşturulurken hata: {str(e)}")


@router.get("/humaneval/{task_id:path}", response_model=GraphData)
def generate_humaneval_graph(
    task_id: str,
    graph_type: Literal["cfg", "ast"] = Query("cfg", description="Graf tipi: cfg veya ast"),
    source_type: Literal["full", "canonical"] = Query("full", description="full (prompt + çözüm) veya canonical (sadece çözüm)")
):
    """
    Belirli bir HumanEval problemine ait kodun grafını üretir.
    """
    task = dataset_service.get_task_by_id(task_id)
    if not task:
        raise HTTPException(status_code=404, detail=f"HumanEval görevi bulunamadı: {task_id}")

    if source_type == "full":
        code = task.full_code
    else:
        # Canonical solution girintili geldiğinde çöz
        dedented = textwrap.dedent(task.canonical_solution)
        # Eğer çıplak return içeriyorsa ve fonksiyon başlığı yoksa, wrapper ekle
        if "return " in dedented and not dedented.strip().startswith("def "):
            code = f"def {task.entry_point}():\n" + textwrap.indent(dedented, "    ")
        else:
            code = dedented

    generator = GraphGeneratorFactory.get_generator(graph_type)
    return generator.generate(code=code, function_name=task.entry_point)
