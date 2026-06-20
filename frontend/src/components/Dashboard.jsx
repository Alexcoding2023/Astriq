import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useTopic } from "../lib/TopicContext.jsx";
import KnowledgeGraph from "./KnowledgeGraph.jsx";

function MetricCard({ label, value }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-sm text-slate-400">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-slate-900">{value}</p>
    </div>
  );
}

export default function Dashboard({ refreshKey }) {
  const { currentTopicId } = useTopic();
  const [concepts, setConcepts] = useState([]);
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    if (!currentTopicId) return;
    setLoading(true);
    Promise.all([api.getGraph(currentTopicId), api.listNotes(currentTopicId)]).then(([graph, notesRes]) => {
      setConcepts(graph.concepts || []);
      setNotes(notesRes || []);
      setLoading(false);
    });
  }, [currentTopicId, refreshKey]);

  const dueConcepts = useMemo(() => {
    const now = new Date();
    return concepts.filter((c) => c.next_review && new Date(c.next_review) <= now);
  }, [concepts]);

  if (loading) return <p className="text-sm text-slate-400">Loading dashboard...</p>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-4">
        <MetricCard label="Total concepts" value={concepts.length} />
        <MetricCard label="Notes" value={notes.length} />
        <MetricCard label="Study streak" value="—" />
        <MetricCard label="Due for review" value={dueConcepts.length} />
      </div>

      <div>
        <h2 className="mb-2 text-sm font-medium text-slate-500">Knowledge graph</h2>
        <KnowledgeGraph
          compact
          refreshKey={refreshKey}
          onSelectConcept={(c) => navigate("/graph", { state: { conceptId: c.id } })}
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <h2 className="border-b border-slate-200 px-4 py-3 text-sm font-medium text-slate-900">
          Due for review
        </h2>
        {dueConcepts.length === 0 ? (
          <p className="px-4 py-6 text-sm text-slate-400">Nothing due right now.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {dueConcepts.map((c) => (
              <li key={c.id} className="flex items-center justify-between px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-slate-900">{c.name}</p>
                  <p className="text-xs text-slate-400">
                    Last reviewed: {c.last_reviewed ? new Date(c.last_reviewed).toLocaleDateString() : "never"} ·
                    Confidence: {Math.round((c.confidence_score ?? 0) * 100)}%
                  </p>
                </div>
                <button
                  onClick={() => navigate("/study", { state: { conceptId: c.id } })}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white"
                >
                  Study now
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
