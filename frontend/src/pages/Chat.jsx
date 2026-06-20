import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useTopic } from "../lib/TopicContext.jsx";
import MathMessage from "../components/MathMessage.jsx";

function groupByDate(sessions) {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfYesterday = new Date(startOfToday);
  startOfYesterday.setDate(startOfYesterday.getDate() - 1);
  const sevenDaysAgo = new Date(startOfToday);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const thirtyDaysAgo = new Date(startOfToday);
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const groups = { Today: [], Yesterday: [], "Previous 7 days": [], "Previous 30 days": [], Older: [] };

  for (const session of sessions) {
    const date = new Date(session.created_at);
    if (date >= startOfToday) groups["Today"].push(session);
    else if (date >= startOfYesterday) groups["Yesterday"].push(session);
    else if (date >= sevenDaysAgo) groups["Previous 7 days"].push(session);
    else if (date >= thirtyDaysAgo) groups["Previous 30 days"].push(session);
    else groups["Older"].push(session);
  }

  return Object.entries(groups).filter(([, items]) => items.length > 0);
}

export default function Chat() {
  const { currentTopicId } = useTopic();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(null);
  const [search, setSearch] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    if (!currentTopicId) return;
    setLoading(true);
    api
      .listSessions(currentTopicId)
      .then((data) => {
        setSessions(data);
        setSelectedId(data[0]?.id ?? null);
      })
      .finally(() => setLoading(false));
  }, [currentTopicId]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return sessions;
    return sessions.filter((s) => s.concepts?.name?.toLowerCase().includes(term));
  }, [sessions, search]);

  const grouped = useMemo(() => groupByDate(filtered), [filtered]);
  const selected = sessions.find((s) => s.id === selectedId) || null;

  if (loading) return <p className="text-sm text-slate-400">Loading conversations...</p>;

  return (
    <div className="mx-auto flex h-[calc(100vh-140px)] max-w-6xl overflow-hidden rounded-xl border border-slate-200 bg-white">
      <aside className="flex w-72 shrink-0 flex-col border-r border-slate-200">
        <div className="border-b border-slate-200 p-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search conversations..."
            className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
          />
        </div>

        <div className="flex-1 overflow-y-auto">
          {sessions.length === 0 ? (
            <p className="p-4 text-sm text-slate-400">No conversations yet.</p>
          ) : grouped.length === 0 ? (
            <p className="p-4 text-sm text-slate-400">No matches.</p>
          ) : (
            grouped.map(([label, items]) => (
              <div key={label}>
                <p className="px-3 pt-3 pb-1 text-xs font-medium uppercase text-slate-400">{label}</p>
                {items.map((session) => (
                  <button
                    key={session.id}
                    onClick={() => setSelectedId(session.id)}
                    className={`block w-full px-3 py-2 text-left text-sm ${
                      session.id === selectedId ? "bg-slate-100 text-slate-900" : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <p className="truncate font-medium">{session.concepts?.name}</p>
                    <p className="truncate text-xs text-slate-400">
                      {new Date(session.created_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} ·{" "}
                      {session.completed ? "Completed" : "Incomplete"}
                    </p>
                  </button>
                ))}
              </div>
            ))
          )}
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto">
        {!selected ? (
          <div className="flex h-full items-center justify-center">
            <p className="text-sm text-slate-400">
              {sessions.length === 0 ? (
                <>
                  No study sessions yet. Start one from the{" "}
                  <button onClick={() => navigate("/graph")} className="underline">
                    knowledge graph
                  </button>
                  .
                </>
              ) : (
                "Select a conversation"
              )}
            </p>
          </div>
        ) : (
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">{selected.concepts?.name}</p>
                <p className="text-xs text-slate-400">
                  {new Date(selected.created_at).toLocaleString()}
                  {selected.completed &&
                    ` · +${Math.round(
                      ((selected.confidence_after ?? selected.confidence_before ?? 0) -
                        (selected.confidence_before ?? 0)) *
                        100
                    )}% confidence`}
                </p>
              </div>
              <button
                onClick={() => navigate("/study", { state: { conceptId: selected.concept_id } })}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Study again
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              {(selected.messages || []).map((m, i) => (
                <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[75%] rounded-lg px-3 py-2 text-sm ${
                      m.role === "user" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-900"
                    }`}
                  >
                    <MathMessage content={m.content} invert={m.role === "user"} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
