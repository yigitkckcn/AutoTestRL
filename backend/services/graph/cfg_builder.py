"""Control Flow Graph (CFG) Oluşturucu (Builder Pattern).

Düğümleri, kenarları, dallanma koşullarını ve döngü geri dönüşlerini
adım adım inşa eden ve NetworkX grafı üzerinde hesaplayan builder sınıfı.
"""

from typing import Any, Dict, List, Optional
import networkx as nx

from backend.models.graph import (
    GraphData,
    GraphEdge,
    GraphEdgeType,
    GraphNode,
    GraphNodeType,
)


class CFGBuilder:
    """CFG inşası için Builder tasarım kalıbı uygulayan sınıf."""

    def __init__(self) -> None:
        self.graph: nx.DiGraph = nx.DiGraph()
        self._node_counter: int = 0
        self._edge_counter: int = 0
        self.entry_node_id: Optional[str] = None
        self.exit_node_ids: List[str] = []
        self._metadata: Dict[str, Any] = {}

    def create_node(
        self,
        node_type: GraphNodeType,
        label: str,
        code_snippet: str = "",
        line_start: Optional[int] = None,
        line_end: Optional[int] = None,
        properties: Optional[Dict[str, Any]] = None,
        custom_id: Optional[str] = None,
    ) -> str:
        """Yeni bir CFG düğümü ekler ve düğüm kimliğini döndürür."""
        if custom_id:
            node_id = custom_id
        else:
            self._node_counter += 1
            node_id = f"node_{self._node_counter}"

        node_data = {
            "id": node_id,
            "label": label,
            "code_snippet": code_snippet,
            "node_type": node_type,
            "line_start": line_start,
            "line_end": line_end,
            "properties": properties or {},
        }
        self.graph.add_node(node_id, **node_data)
        return node_id

    def add_edge(
        self,
        source: str,
        target: str,
        label: Optional[str] = "",
        edge_type: GraphEdgeType = "flow",
    ) -> Optional[str]:
        """İki düğüm arasında yönlü bir kenar oluşturur."""
        if not source or not target:
            return None
        if not self.graph.has_node(source) or not self.graph.has_node(target):
            return None

        # Çoklu aynı kenar eklenmesini önle
        if self.graph.has_edge(source, target):
            existing = self.graph.edges[source, target]
            if existing.get("edge_type") == edge_type and existing.get("label") == (label or ""):
                return existing.get("id")

        self._edge_counter += 1
        edge_id = f"edge_{self._edge_counter}"
        self.graph.add_edge(
            source,
            target,
            id=edge_id,
            label=label or "",
            edge_type=edge_type,
        )
        return edge_id

    def set_entry_node(self, node_id: str) -> None:
        """Grafın başlangıç düğümünü belirler."""
        self.entry_node_id = node_id

    def add_exit_node(self, node_id: str) -> None:
        """Grafın bitiş/çıkış düğümlerine ekleme yapar."""
        if node_id not in self.exit_node_ids:
            self.exit_node_ids.append(node_id)

    def set_metadata(self, key: str, value: Any) -> None:
        """Grafa ek meta veri iliştirir."""
        self._metadata[key] = value

    def calculate_cyclomatic_complexity(self) -> int:
        """McCabe Döngüsel Karmaşıklığını hesaplar: M = E - N + 2P.

        Tek bileşenli bağlı akış çizgelerinde M = E - N + 2 formülü geçerlidir.
        Minimum karmaşıklık 1 olarak kabul edilir.
        """
        num_nodes = self.graph.number_of_nodes()
        num_edges = self.graph.number_of_edges()

        if num_nodes == 0:
            return 1

        # Bağlı bileşen sayısı (P)
        undirected = self.graph.to_undirected()
        components = nx.number_connected_components(undirected) if num_nodes > 0 else 1
        p = max(1, components)

        complexity = num_edges - num_nodes + (2 * p)
        return max(1, complexity)

    def build(self) -> GraphData:
        """Toplanan graf verilerinden doğrulanmış GraphData nesnesini üretir."""
        nodes: List[GraphNode] = []
        for node_id, data in self.graph.nodes(data=True):
            nodes.append(
                GraphNode(
                    id=node_id,
                    label=data.get("label", node_id),
                    code_snippet=data.get("code_snippet", ""),
                    node_type=data.get("node_type", "statement"),
                    line_start=data.get("line_start"),
                    line_end=data.get("line_end"),
                    properties=data.get("properties", {}),
                )
            )

        edges: List[GraphEdge] = []
        for u, v, data in self.graph.edges(data=True):
            edges.append(
                GraphEdge(
                    id=data.get("id", f"edge_{u}_{v}"),
                    source=u,
                    target=v,
                    label=data.get("label", ""),
                    edge_type=data.get("edge_type", "flow"),
                )
            )

        cc = self.calculate_cyclomatic_complexity()

        return GraphData(
            graph_type="cfg",
            nodes=nodes,
            edges=edges,
            cyclomatic_complexity=cc,
            total_nodes=len(nodes),
            total_edges=len(edges),
            entry_node_id=self.entry_node_id,
            exit_node_ids=self.exit_node_ids,
            metadata=self._metadata,
        )
