import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import KnowledgeGraph from "../components/KnowledgeGraph.jsx";

export default function Graph() {
  const location = useLocation();
  const navigate = useNavigate();
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);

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
  }, [selected]);

  return (
    <div className="mx-auto flex max-w-6xl gap-6">
      <div className="flex-1">
        <KnowledgeGraph onSelectConcept={setSelected} />
      </div>

      {selected && (
        <aside className="w-80 shrink-0 rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="text-lg font-semibold text-slate-900">{selected.name}</h2>
          <p className="mt-2 text-sm text-slate-500">{selected.description || "No description yet."}</p>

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
        </aside>
      )}
    </div>
  );
}
