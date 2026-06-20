import { useState } from "react";
import { api } from "../lib/api";
import { useTopic } from "../lib/TopicContext.jsx";

const TABS = ["Text", "PDF", "Audio", "YouTube"];

export default function UploadPanel({ onIngested }) {
  const { refreshTopics, selectTopic } = useTopic();
  const [tab, setTab] = useState("Text");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [lastTopic, setLastTopic] = useState(null);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");

  async function runIngest(task) {
    setBusy(true);
    setError(null);
    setLastTopic(null);
    try {
      const note = await task();
      setTitle("");
      setContent("");
      setYoutubeUrl("");
      if (note.topic) {
        if (note.topic.is_new) await refreshTopics();
        selectTopic(note.topic.id);
        setLastTopic(note.topic);
      }
      onIngested?.(note);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl bg-white p-6 shadow">
      <p className="mb-3 text-xs text-slate-400">The AI sorts each note into the right topic automatically.</p>
      <div className="mb-4 flex gap-2 border-b border-slate-200">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3 py-2 text-sm font-medium ${
              tab === t ? "border-b-2 border-slate-900 text-slate-900" : "text-slate-400"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "Text" && (
        <div className="space-y-3">
          <input
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            placeholder="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <textarea
            className="h-32 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            placeholder="Paste your notes..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
          <button
            disabled={busy || !title || !content}
            onClick={() => runIngest(() => api.ingestText(title, content))}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
          >
            {busy ? "Saving..." : "Save note"}
          </button>
        </div>
      )}

      {(tab === "PDF" || tab === "Audio") && (
        <div className="space-y-3">
          <input
            type="file"
            accept={tab === "PDF" ? ".pdf,.docx" : ".mp3,.wav,.m4a"}
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) runIngest(() => api.ingestFile(file));
            }}
            className="w-full text-sm"
          />
          {busy && <p className="text-sm text-slate-500">Processing, this may take a few seconds...</p>}
        </div>
      )}

      {tab === "YouTube" && (
        <div className="space-y-3">
          <input
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            placeholder="https://youtube.com/watch?v=..."
            value={youtubeUrl}
            onChange={(e) => setYoutubeUrl(e.target.value)}
          />
          <button
            disabled={busy || !youtubeUrl}
            onClick={() => runIngest(() => api.ingestYoutube(youtubeUrl, title))}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
          >
            {busy ? "Transcribing..." : "Ingest video"}
          </button>
        </div>
      )}

      {lastTopic && (
        <p className="mt-3 text-sm text-emerald-600">
          Sorted into <span className="font-medium">{lastTopic.name}</span>
          {lastTopic.is_new ? " (new topic)" : ""}.
        </p>
      )}
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
    </div>
  );
}
