import { useCallback, useEffect, useMemo, useState } from "react";
import ReactFlow, { Background, Controls, MiniMap } from "reactflow";
import "reactflow/dist/style.css";
import { api } from "../lib/api";

function confidenceColor(score) {
  const clamped = Math.max(0, Math.min(1, score ?? 0.5));
  const hue = clamped * 120; // 0 = red, 120 = green
  return `hsl(${hue}, 70%, 45%)`;
}

export default function KnowledgeGraph({ onSelectConcept, compact = false }) {
  const [concepts, setConcepts] = useState([]);
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getGraph()
      .then(({ concepts, links }) => {
        setConcepts(concepts || []);
        setLinks(links || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const nodes = useMemo(
    () =>
      concepts.map((concept, i) => ({
        id: concept.id,
        data: { label: concept.name },
        position: {
          x: 150 * (i % 6),
          y: 120 * Math.floor(i / 6),
        },
        style: {
          background: confidenceColor(concept.confidence_score),
          color: "white",
          border: "none",
          borderRadius: 8,
          padding: 8,
          fontSize: compact ? 10 : 12,
        },
      })),
    [concepts, compact]
  );

  const edges = useMemo(
    () =>
      links.map((link) => ({
        id: link.id,
        source: link.concept_a,
        target: link.concept_b,
        style: { strokeWidth: Math.max(1, link.strength * 4) },
      })),
    [links]
  );

  const handleNodeClick = useCallback(
    (_event, node) => {
      const concept = concepts.find((c) => c.id === node.id);
      onSelectConcept?.(concept);
    },
    [concepts, onSelectConcept]
  );

  if (loading) return <p className="text-sm text-slate-400">Loading graph...</p>;
  if (!concepts.length) return <p className="text-sm text-slate-400">No concepts yet. Upload a note to get started.</p>;

  return (
    <div style={{ height: compact ? 240 : 600 }} className="rounded-xl border border-slate-200 bg-white">
      <ReactFlow nodes={nodes} edges={edges} onNodeClick={handleNodeClick} fitView>
        <Background />
        {!compact && <Controls />}
        {!compact && <MiniMap />}
      </ReactFlow>
    </div>
  );
}
