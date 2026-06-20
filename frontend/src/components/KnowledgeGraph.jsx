import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ReactFlow, { Background, Controls, MiniMap, useEdgesState, useNodesState } from "reactflow";
import "reactflow/dist/style.css";
import { forceCenter, forceCollide, forceLink, forceManyBody, forceSimulation } from "d3-force";
import { api } from "../lib/api";
import { useTopic } from "../lib/TopicContext.jsx";

function confidenceColor(score) {
  const clamped = Math.max(0, Math.min(1, score ?? 0.5));
  const hue = clamped * 120; // 0 = red, 120 = green
  return `hsl(${hue}, 70%, 45%)`;
}

function computeLayout(concepts, links) {
  const simNodes = concepts.map((c) => ({ id: c.id }));
  const simLinks = links.map((l) => ({ source: l.concept_a, target: l.concept_b }));

  const simulation = forceSimulation(simNodes)
    .force(
      "link",
      forceLink(simLinks)
        .id((d) => d.id)
        .distance(140)
        .strength(0.3)
    )
    .force("charge", forceManyBody().strength(-250))
    .force("center", forceCenter(0, 0))
    .force("collide", forceCollide(70))
    .stop();

  for (let i = 0; i < 300; i++) simulation.tick();

  const positions = {};
  for (const n of simNodes) positions[n.id] = { x: n.x, y: n.y };
  return positions;
}

export default function KnowledgeGraph({ onSelectConcept, refreshKey, compact = false }) {
  const { currentTopicId } = useTopic();
  const [concepts, setConcepts] = useState([]);
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const reactFlowInstanceRef = useRef(null);

  useEffect(() => {
    if (!currentTopicId) return;
    setLoading(true);
    setSearchTerm("");
    api
      .getGraph(currentTopicId)
      .then(({ concepts, links }) => {
        setConcepts(concepts || []);
        setLinks(links || []);
      })
      .finally(() => setLoading(false));
  }, [currentTopicId, refreshKey]);

  useEffect(() => {
    if (!concepts.length) {
      setNodes([]);
      setEdges([]);
      return;
    }

    const positions = computeLayout(concepts, links);

    setNodes(
      concepts.map((concept) => ({
        id: concept.id,
        data: { label: concept.name },
        position: positions[concept.id] ?? { x: 0, y: 0 },
        style: {
          background: confidenceColor(concept.confidence_score),
          color: "white",
          border: "none",
          borderRadius: 8,
          padding: 8,
          fontSize: compact ? 10 : 12,
        },
      }))
    );

    setEdges(
      links.map((link) => ({
        id: link.id,
        source: link.concept_a,
        target: link.concept_b,
        style: { strokeWidth: Math.max(1, link.strength * 4) },
      }))
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [concepts, links]);

  const matchedIds = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return new Set();
    return new Set(concepts.filter((c) => c.name.toLowerCase().includes(term)).map((c) => c.id));
  }, [searchTerm, concepts]);

  useEffect(() => {
    setNodes((nds) =>
      nds.map((n) => {
        const isMatch = matchedIds.has(n.id);
        const dimmed = matchedIds.size > 0 && !isMatch;
        return {
          ...n,
          style: {
            ...n.style,
            opacity: dimmed ? 0.25 : 1,
            boxShadow: isMatch ? "0 0 0 3px #facc15" : "none",
          },
        };
      })
    );

    if (matchedIds.size > 0 && reactFlowInstanceRef.current) {
      const matchedNodes = nodes.filter((n) => matchedIds.has(n.id));
      if (matchedNodes.length > 0) {
        reactFlowInstanceRef.current.fitView({ nodes: matchedNodes, duration: 500, padding: 0.4, maxZoom: 1.5 });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchedIds]);

  const handleNodeClick = useCallback(
    (_event, node) => {
      const concept = concepts.find((c) => c.id === node.id);
      onSelectConcept?.(concept);
    },
    [concepts, onSelectConcept]
  );

  const handleEdgesDelete = useCallback((deleted) => {
    deleted.forEach((edge) => {
      api.deleteLink(edge.id).catch(() => {});
    });
  }, []);

  if (loading) return <p className="text-sm text-slate-400">Loading graph...</p>;
  if (!concepts.length) return <p className="text-sm text-slate-400">No concepts yet. Upload a note to get started.</p>;

  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search concepts..."
          className={`rounded-lg border border-slate-200 px-3 ${compact ? "py-1 text-xs" : "py-1.5 text-sm"} flex-1`}
        />
        {searchTerm && (
          <>
            <span className="text-xs text-slate-400">{matchedIds.size} match{matchedIds.size === 1 ? "" : "es"}</span>
            <button onClick={() => setSearchTerm("")} className="text-xs text-slate-400 hover:text-slate-700">
              Clear
            </button>
          </>
        )}
      </div>
      <div style={{ height: compact ? 220 : 600 }} className="rounded-xl border border-slate-200 bg-white">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeClick={handleNodeClick}
          onEdgesDelete={!compact ? handleEdgesDelete : undefined}
          deleteKeyCode={!compact ? ["Backspace", "Delete"] : []}
          onInit={(instance) => (reactFlowInstanceRef.current = instance)}
          fitView
        >
          <Background />
          {!compact && <Controls />}
          {!compact && <MiniMap />}
        </ReactFlow>
      </div>
    </div>
  );
}
