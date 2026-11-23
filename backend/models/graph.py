"""
Graf Modelleri (Control Flow Graph ve AST)
"""
from typing import List, Optional, Dict, Any, Literal
from pydantic import BaseModel, Field

GraphNodeType = Literal[
    "entry",
    "exit",
    "condition",
    "loop",
    "statement",
    "return",
    "ast"
]

GraphEdgeType = Literal[
    "flow",
    "true_branch",
    "false_branch",
    "loop_back",
    "ast_child"
]


class GraphNode(BaseModel):
    """Graf Düğümü Modeli"""
    id: str = Field(..., description="Benzersiz düğüm kimliği")
    label: str = Field(..., description="Görüntülenecek başlık/özet")
    code_snippet: str = Field(default="", description="İlgili kaynak kod parçası")
    node_type: GraphNodeType = Field(..., description="Düğüm tipi (entry, condition, statement, vb.)")
    line_start: Optional[int] = Field(default=None, description="Başlangıç satır no")
    line_end: Optional[int] = Field(default=None, description="Bitiş satır no")
    properties: Dict[str, Any] = Field(default_factory=dict, description="Ek meta veriler")


class GraphEdge(BaseModel):
    """Graf Kenarı Modeli"""
    id: str = Field(..., description="Benzersiz kenar kimliği")
    source: str = Field(..., description="Kaynak düğüm kimliği")
    target: str = Field(..., description="Hedef düğüm kimliği")
    label: Optional[str] = Field(default="", description="Kenar etiketi (True, False, vb.)")
    edge_type: GraphEdgeType = Field(default="flow", description="Kenar tipi")


class GraphData(BaseModel):
    """Graf Yanıt Modeli"""
    graph_type: Literal["cfg", "ast"] = Field(..., description="Graf tipi: cfg veya ast")
    nodes: List[GraphNode] = Field(default_factory=list)
    edges: List[GraphEdge] = Field(default_factory=list)
    cyclomatic_complexity: int = Field(default=1, description="McCabe Döngüsel Karmaşıklığı: E - N + 2")
    total_nodes: int = Field(default=0)
    total_edges: int = Field(default=0)
    entry_node_id: Optional[str] = Field(default=None)
    exit_node_ids: List[str] = Field(default_factory=list)
    metadata: Dict[str, Any] = Field(default_factory=dict)


class GraphRequest(BaseModel):
    """Graf Üretim İsteği"""
    code: str = Field(..., description="Ayrıştırılacak Python kaynak kodu")
    graph_type: Literal["cfg", "ast"] = Field(default="cfg", description="Graf tipi: cfg veya ast")
    function_name: Optional[str] = Field(default=None, description="Belirli bir fonksiyon hedefleniyorsa adı")
