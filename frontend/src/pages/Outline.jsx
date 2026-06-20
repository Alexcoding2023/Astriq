import { useEffect, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import { api } from "../lib/api";
import { useTopic } from "../lib/TopicContext.jsx";

function MetricCard({ label, value }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-sm text-slate-400">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-slate-900">{value}</p>
    </div>
  );
}

export default function Outline() {
  const { currentTopicId, currentTopic, refreshTopics } = useTopic();
  const [concepts, setConcepts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  useEffect(() => {
    if (!currentTopicId) return;
    setLoading(true);
    api
      .getGraph(currentTopicId)
      .then(({ concepts }) => setConcepts(concepts || []))
      .finally(() => setLoading(false));
  }, [currentTopicId]);

  const stats = useMemo(() => {
    if (!concepts.length) return { count: 0, avgConfidence: 0, due: 0 };
    const now = new Date();
    const avg = concepts.reduce((sum, c) => sum + (c.confidence_score ?? 0.5), 0) / concepts.length;
    const due = concepts.filter((c) => c.next_review && new Date(c.next_review) <= now).length;
    return { count: concepts.length, avgConfidence: avg, due };
  }, [concepts]);

  async function handleGenerate() {
    setBusy(true);
    setError(null);
    try {
      await api.generateOutline(currentTopicId);
      await refreshTopics();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function startEdit() {
    setDraft(currentTopic?.outline || "");
    setEditing(true);
  }

  async function saveEdit() {
    setBusy(true);
    setError(null);
    try {
      await api.updateOutline(currentTopicId, draft);
      await refreshTopics();
      setEditing(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="text-sm text-slate-400">Loading outline...</p>;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-slate-900">{currentTopic?.name} outline</h1>
        <p className="text-sm text-slate-400">A living study guide the tutor keeps up to date as you learn.</p>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <MetricCard label="Concepts" value={stats.count} />
        <MetricCard label="Avg. confidence" value={`${Math.round(stats.avgConfidence * 100)}%`} />
        <MetricCard label="Due for review" value={stats.due} />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <div>
            <p className="text-sm font-medium text-slate-900">Outline</p>
            {currentTopic?.outline_updated_at && (
              <p className="text-xs text-slate-400">
                Last updated {new Date(currentTopic.outline_updated_at).toLocaleString()}
              </p>
            )}
          </div>
          <div className="flex gap-2">
            {editing ? (
              <>
                <button
                  onClick={saveEdit}
                  disabled={busy}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-40"
                >
                  Save
                </button>
                <button
                  onClick={() => setEditing(false)}
                  disabled={busy}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
              </>
            ) : (
              <>
                {currentTopic?.outline && (
                  <button
                    onClick={startEdit}
                    disabled={busy}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Edit
                  </button>
                )}
                <button
                  onClick={handleGenerate}
                  disabled={busy || stats.count === 0}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  {busy ? "Generating..." : currentTopic?.outline ? "Regenerate" : "Generate outline"}
                </button>
              </>
            )}
          </div>
        </div>

        <div className="p-5">
          {editing ? (
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="h-96 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm"
            />
          ) : currentTopic?.outline ? (
            <div className="prose prose-sm max-w-none">
              <ReactMarkdown>{currentTopic.outline}</ReactMarkdown>
            </div>
          ) : (
            <p className="text-sm text-slate-400">
              {stats.count === 0
                ? "Upload some notes first, then generate an outline from the concepts."
                : "No outline yet. Generate one from your current concepts."}
            </p>
          )}
        </div>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
