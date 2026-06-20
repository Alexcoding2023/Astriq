import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import KnowledgeGraph from "../components/KnowledgeGraph.jsx";

export default function Graph() {
  const location = useLocation();
  const navigate = useNavigate();
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const conceptId = location.state?.conceptId;
    if (!conceptId) return;
    api.getConcept(conceptId).then(({ concept }) => setSelected(concept));
  }, [location.state]);

  useEffect(() => {
    if (!selected) {
      setDetail(null);
      return;
    }
    api.getConcept(selected.id).then(setDetail);
    setEditing(false);
    setEditName(selected.name || "");
    setEditDescription(selected.description || "");
  }, [selected]);

  function selectConcept(concept) {
    setSelected(concept);
  }

  async function saveEdit() {
    setBusy(true);
    try {
      const updated = await api.updateConcept(selected.id, {
        name: editName,
        description: editDescription,
      });
      setSelected(updated);
      setEditing(false);
      setRefreshKey((k) => k + 1);
    } finally {
      setBusy(false);
    }
  }

  async function deleteConcept() {
    if (!window.confirm(`Delete "${selected.name}"? This removes it from the graph and any study sessions.`)) {
      return;
    }
    setBusy(true);
    try {
      await api.deleteConcept(selected.id);
      setSelected(null);
      setRefreshKey((k) => k + 1);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-6xl gap-6">
      <div className="flex-1">
        <p className="mb-2 text-xs text-slate-400">
          Drag nodes to rearrange. Select an edge and press Delete/Backspace to remove a link.
        </p>
        <KnowledgeGraph onSelectConcept={selectConcept} refreshKey={refreshKey} />
      </div>

      {selected && (
        <aside className="w-80 shrink-0 rounded-xl border border-slate-200 bg-white p-4">
          {editing ? (
            <div className="space-y-3">
              <input
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
              />
              <textarea
                className="h-24 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
              />
              <div className="flex gap-2">
                <button
                  onClick={saveEdit}
                  disabled={busy || !editName.trim()}
                  className="flex-1 rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-40"
                >
                  Save
                </button>
                <button
                  onClick={() => setEditing(false)}
                  disabled={busy}
                  className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between">
                <h2 className="text-lg font-semibold text-slate-900">{selected.name}</h2>
                <button onClick={() => setEditing(true)} className="text-sm text-slate-400 hover:text-slate-700">
                  Edit
                </button>
              </div>
              <p className="mt-2 text-sm text-slate-500">{selected.description || "No description yet."}</p>
            </>
          )}

          <p className="mt-4 text-xs font-medium uppercase text-slate-400">Linked notes</p>
          <ul className="mt-1 space-y-1">
            {detail?.notes?.length ? (
              detail.notes.map((n) => (
                <li key={n.note_id} className="text-sm text-slate-700">
                  {n.notes?.title}
                </li>
              ))
            ) : (
              <li className="text-sm text-slate-400">No notes linked.</li>
            )}
          </ul>

          <button
            onClick={() => navigate("/study", { state: { conceptId: selected.id } })}
            className="mt-6 w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white"
          >
            Start study session
          </button>
          <button
            onClick={deleteConcept}
            disabled={busy}
            className="mt-2 w-full rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-40"
          >
            Delete concept
          </button>
        </aside>
      )}
    </div>
  );
}
