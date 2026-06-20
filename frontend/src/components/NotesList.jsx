import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useTopic } from "../lib/TopicContext.jsx";

export default function NotesList({ refreshKey, onChanged }) {
  const { currentTopicId } = useTopic();
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!currentTopicId) return;
    setLoading(true);
    api
      .listNotes(currentTopicId)
      .then(setNotes)
      .finally(() => setLoading(false));
  }, [currentTopicId, refreshKey]);

  function startEdit(note) {
    setEditingId(note.id);
    setEditTitle(note.title || "");
    setEditContent(note.content || "");
  }

  async function saveEdit(id) {
    setBusy(true);
    try {
      await api.updateNote(id, { title: editTitle, content: editContent });
      setEditingId(null);
      const fresh = await api.listNotes(currentTopicId);
      setNotes(fresh);
      onChanged?.();
    } finally {
      setBusy(false);
    }
  }

  async function deleteNote(note) {
    if (!window.confirm(`Delete "${note.title}"? Its concepts stay in the graph unless unused elsewhere.`)) {
      return;
    }
    setBusy(true);
    try {
      await api.deleteNote(note.id);
      setNotes((prev) => prev.filter((n) => n.id !== note.id));
      onChanged?.();
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="text-sm text-slate-400">Loading notes...</p>;

  return (
    <div className="rounded-xl border border-slate-200 bg-white">
      <h2 className="border-b border-slate-200 px-4 py-3 text-sm font-medium text-slate-900">Your notes</h2>
      {notes.length === 0 ? (
        <p className="px-4 py-6 text-sm text-slate-400">No notes yet. Upload something above.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {notes.map((note) => (
            <li key={note.id} className="px-4 py-3">
              {editingId === note.id ? (
                <div className="space-y-2">
                  <input
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                  />
                  <textarea
                    className="h-32 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={() => saveEdit(note.id)}
                      disabled={busy || !editTitle.trim()}
                      className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-40"
                    >
                      Save
                    </button>
                    <button
                      onClick={() => setEditingId(null)}
                      disabled={busy}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{note.title}</p>
                    <p className="text-xs text-slate-400">
                      {note.source_type} · {new Date(note.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex gap-3">
                    <button
                      onClick={() => startEdit(note)}
                      className="text-sm font-medium text-slate-500 hover:text-slate-900"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => deleteNote(note)}
                      disabled={busy}
                      className="text-sm font-medium text-red-500 hover:text-red-700 disabled:opacity-40"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
