import { useState } from "react";
import { api } from "../lib/api";
import { useTopic } from "../lib/TopicContext.jsx";

export default function TopicSwitcher() {
  const { topics, currentTopicId, currentTopic, selectTopic, addTopic } = useTopic();
  const [busy, setBusy] = useState(false);

  async function handleNewTopic() {
    const name = window.prompt("Name for the new topic:");
    if (!name || !name.trim()) return;
    setBusy(true);
    try {
      await addTopic(name.trim());
    } finally {
      setBusy(false);
    }
  }

  async function handleRename() {
    if (!currentTopic) return;
    const name = window.prompt("Rename topic:", currentTopic.name);
    if (!name || !name.trim() || name.trim() === currentTopic.name) return;
    setBusy(true);
    try {
      await api.renameTopic(currentTopic.id, name.trim());
      window.location.reload();
    } finally {
      setBusy(false);
    }
  }

  async function handleClear() {
    if (!currentTopic) return;
    if (
      !window.confirm(
        `Clear everything in "${currentTopic.name}"? This deletes all its notes and concepts. The topic itself stays.`
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      await api.clearTopic(currentTopic.id);
      window.location.reload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-2">
      <select
        value={currentTopicId || ""}
        onChange={(e) => selectTopic(e.target.value)}
        disabled={busy}
        className="rounded-lg border border-slate-200 px-2 py-1.5 text-sm font-medium text-slate-700"
      >
        {topics.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </select>
      <button onClick={handleNewTopic} disabled={busy} title="New topic" className="text-sm text-slate-400 hover:text-slate-700">
        +
      </button>
      <button onClick={handleRename} disabled={busy} title="Rename topic" className="text-sm text-slate-400 hover:text-slate-700">
        Rename
      </button>
      <button onClick={handleClear} disabled={busy} title="Clear topic" className="text-sm text-red-400 hover:text-red-600">
        Clear
      </button>
    </div>
  );
}
